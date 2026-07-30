#!/usr/bin/env node

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const apiBaseUrl = process.env.SOUNDLENS_API_BASE_URL ?? 'http://127.0.0.1:5123'
const datasetPath = path.resolve(
  process.cwd(),
  process.argv[2] ?? 'scripts/investigation-evals/investigation-plan-cases.json',
)

try {
  const dataset = JSON.parse(await readFile(datasetPath, 'utf8'))
  validateDataset(dataset)
  const fixturePaths = dataset.fixturePaths.map((fixturePath) =>
    path.resolve(path.dirname(datasetPath), fixturePath),
  )
  const imported = await request('/api/import', {
    method: 'POST',
    body: {
      filePaths: fixturePaths,
    },
  })
  if (imported.succeededFiles?.length !== 2) {
    throw new Error('The planning eval requires exactly two successfully imported WAV fixtures.')
  }

  let failed = 0
  for (const evalCase of dataset.cases) {
    try {
      const draft = await request('/api/investigations/current', {
        method: 'PUT',
        body: {
          question: evalCase.question,
          referenceRecordingId: imported.succeededFiles[0].recordingId,
          targetRecordingId: imported.succeededFiles[1].recordingId,
        },
      })
      const planned = await request('/api/investigations/current/plan', {
        method: 'POST',
        body: { revision: draft.revision },
      })
      const capabilityIds = planned.plan.steps.map((step) => step.capabilityId)
      const limitations = planned.limitations.join(' ')
      const failures = [
        ...evalCase.required
          .filter((id) => !capabilityIds.includes(id))
          .map((id) => `missing ${id}`),
        ...evalCase.forbidden
          .filter((id) => capabilityIds.includes(id))
          .map((id) => `unexpected ${id}`),
      ]
      if (
        evalCase.limitationPattern &&
        !new RegExp(evalCase.limitationPattern, 'i').test(limitations)
      ) {
        failures.push(`missing limitation /${evalCase.limitationPattern}/i`)
      }
      if (capabilityIds[0] !== 'comparison_integrity') {
        failures.push('comparison_integrity was not first')
      }
      if (new Set(capabilityIds).size !== capabilityIds.length) {
        failures.push('duplicate capability')
      }

      if (failures.length > 0) {
        failed += 1
        console.error(`FAIL ${evalCase.id}: ${failures.join('; ')}`)
      } else {
        console.log(`PASS ${evalCase.id}: ${capabilityIds.join(', ')}`)
      }
    } catch (error) {
      failed += 1
      console.error(`FAIL ${evalCase.id}: ${formatError(error)}`)
    }
  }

  console.log(`\n${dataset.cases.length - failed}/${dataset.cases.length} cases passed`)
  if (failed > 0) process.exitCode = 1
} catch (error) {
  console.error(`Fatal: ${formatError(error)}`)
  process.exitCode = 1
}

async function request(route, options) {
  const response = await fetch(`${apiBaseUrl}${route}`, {
    method: options.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options.body),
  })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(`${options.method} ${route} returned ${response.status}: ${text}`)
  }
  return JSON.parse(text)
}

function validateDataset(dataset) {
  if (!Array.isArray(dataset.fixturePaths) || dataset.fixturePaths.length !== 2) {
    throw new Error('fixturePaths must contain exactly two WAV paths.')
  }
  if (!Array.isArray(dataset.cases) || dataset.cases.length === 0) {
    throw new Error('cases must be a non-empty array.')
  }
  for (const evalCase of dataset.cases) {
    if (
      !evalCase.id ||
      !evalCase.question ||
      !Array.isArray(evalCase.required) ||
      !Array.isArray(evalCase.forbidden)
    ) {
      throw new Error('Every case requires id, question, required, and forbidden fields.')
    }
  }
}

function formatError(error) {
  return error instanceof Error ? error.message : String(error)
}
