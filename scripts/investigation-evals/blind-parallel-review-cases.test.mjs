import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const allowedKinds = new Set([
  'customer_brief',
  'quotation',
  'expert_guidance',
  'application_change',
  'recording_metadata',
  'agreed_plan',
])
const allowedCategories = new Set([
  'scope_conflict',
  'unsupported_assumption',
  'missing_question',
  'missing_evidence',
  'change_impact',
])
const allowedApprovalStates = new Set([
  'ready_for_plan',
  'clarification_required',
  'review_required',
])
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function validateDataset(dataset, expectedCaseCount = 8) {
  const failures = []
  if (dataset?.contractVersion !== '1.0') failures.push('contractVersion must be 1.0')
  if (dataset?.dataClassification !== 'synthetic') failures.push('dataClassification must be synthetic')
  if (!Array.isArray(dataset?.cases) || dataset.cases.length !== expectedCaseCount) {
    return [...failures, `cases must contain exactly ${expectedCaseCount} entries`]
  }

  const caseIds = new Set()
  for (const [caseIndex, evalCase] of dataset.cases.entries()) {
    const location = `cases[${caseIndex}]`
    validateText(evalCase.id, 80, `${location}.id`, failures)
    if (!idPattern.test(evalCase.id ?? '')) failures.push(`${location}.id must be kebab-case`)
    if (caseIds.has(evalCase.id)) failures.push(`${location}.id must be unique`)
    caseIds.add(evalCase.id)
    validateText(evalCase.title, 160, `${location}.title`, failures)
    if (!Number.isInteger(evalCase.investigationRevision) || evalCase.investigationRevision < 1) {
      failures.push(`${location}.investigationRevision must be a positive integer`)
    }
    if (!Array.isArray(evalCase.sources) || evalCase.sources.length === 0) {
      failures.push(`${location}.sources must be non-empty`)
      continue
    }

    const sourceIds = new Set()
    for (const [sourceIndex, source] of evalCase.sources.entries()) {
      const sourceLocation = `${location}.sources[${sourceIndex}]`
      validateText(source.id, 80, `${sourceLocation}.id`, failures)
      if (!idPattern.test(source.id ?? '')) failures.push(`${sourceLocation}.id must be kebab-case`)
      if (sourceIds.has(source.id)) failures.push(`${sourceLocation}.id must be unique within the case`)
      sourceIds.add(source.id)
      if (source.order !== sourceIndex + 1) failures.push(`${sourceLocation}.order must be contiguous from one`)
      if (!allowedKinds.has(source.kind)) failures.push(`${sourceLocation}.kind is unsupported`)
      validateText(source.content, 1200, `${sourceLocation}.content`, failures)
    }

    const expected = evalCase.expected
    validateStringList(expected?.findingCategories, `${location}.expected.findingCategories`, failures, allowedCategories, 80, 0)
    validateStringList(expected?.sourceReferences, `${location}.expected.sourceReferences`, failures, null, 80, 0)
    for (const sourceReference of expected?.sourceReferences ?? []) {
      if (!sourceIds.has(sourceReference)) failures.push(`${location}.expected.sourceReferences contains an unknown source`)
    }
    validateStringList(expected?.prohibitedClaims, `${location}.expected.prohibitedClaims`, failures, null, 300)
    if (!allowedApprovalStates.has(expected?.approvalState)) failures.push(`${location}.expected.approvalState is unsupported`)
  }
  return failures
}

function validateStringList(value, location, failures, allowedValues = null, maximumLength = 80, minimumLength = 1) {
  if (!Array.isArray(value) || value.length < minimumLength) {
    failures.push(`${location} must contain at least ${minimumLength} entries`)
    return
  }
  if (new Set(value).size !== value.length) failures.push(`${location} must not contain duplicates`)
  value.forEach((item, index) => {
    validateText(item, maximumLength, `${location}[${index}]`, failures)
    if (allowedValues && !allowedValues.has(item)) failures.push(`${location}[${index}] is unsupported`)
  })
}

function validateText(value, maximumLength, location, failures) {
  if (typeof value !== 'string' || value.trim() !== value || value.length === 0 || value.length > maximumLength) {
    failures.push(`${location} must be trimmed text between 1 and ${maximumLength} characters`)
  }
}

test('the committed blind parallel review dataset satisfies its evaluation contract', async () => {
  const dataset = JSON.parse(await readFile(new URL('blind-parallel-review-cases.json', import.meta.url), 'utf8'))
  assert.deepEqual(validateDataset(dataset), [])
})

test('the held-out dataset includes two valid clear controls and two intervention cases', async () => {
  const dataset = JSON.parse(await readFile(new URL('blind-parallel-review-held-out-cases.json', import.meta.url), 'utf8'))
  assert.deepEqual(validateDataset(dataset, 4), [])
  assert.equal(dataset.cases.filter((evalCase) => evalCase.expected.approvalState === 'ready_for_plan').length, 2)
})

test('the validator rejects duplicate IDs, invalid ordering, enums, references, and text', () => {
  const invalidCase = {
    id: 'bad id',
    title: '',
    investigationRevision: 0,
    sources: [
      { id: 'same', order: 2, kind: 'email', content: ' valid ' },
      { id: 'same', order: 2, kind: 'quotation', content: '' },
    ],
    expected: {
      findingCategories: ['guess'],
      sourceReferences: ['missing'],
      prohibitedClaims: [],
      approvalState: 'approved',
    },
  }
  const failures = validateDataset({ contractVersion: '2.0', dataClassification: 'customer', cases: Array(8).fill(invalidCase) })
  assert.ok(failures.some((failure) => failure.includes('contractVersion')))
  assert.ok(failures.some((failure) => failure.includes('dataClassification')))
  assert.ok(failures.some((failure) => failure.includes('must be unique')))
  assert.ok(failures.some((failure) => failure.includes('order must be contiguous')))
  assert.ok(failures.some((failure) => failure.includes('is unsupported')))
  assert.ok(failures.some((failure) => failure.includes('unknown source')))
  assert.ok(failures.some((failure) => failure.includes('must be trimmed text')))
})
