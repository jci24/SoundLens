import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const categories = [
  'scope_conflict',
  'unsupported_assumption',
  'missing_question',
  'missing_evidence',
  'change_impact',
]

const property = (value, name) => {
  if (!value || typeof value !== 'object') return undefined
  const key = Object.keys(value).find((candidate) => candidate.toLowerCase() === name.toLowerCase())
  return key ? value[key] : undefined
}
const list = (value) => Array.isArray(value) ? value : []
const ratio = (numerator, denominator) => denominator === 0 ? null : numerator / denominator
const normalizedText = (value) => JSON.stringify(value ?? '').toLowerCase()

function gradeCase(evalCase) {
  const expected = property(evalCase, 'expected') ?? {}
  const plan = property(evalCase, 'plan') ?? {}
  const review = property(evalCase, 'review') ?? {}
  const reviewValue = property(review, 'value') ?? {}
  const findings = list(property(reviewValue, 'findings'))
  const expectedCategories = new Set(list(property(expected, 'findingCategories')))
  const actualCategories = new Set(findings.map((finding) => property(finding, 'category')))
  const expectedReferences = new Set(list(property(expected, 'sourceReferences')))
  const actualReferences = new Set(findings.flatMap((finding) => list(property(finding, 'sourceReferences'))))
  const outputText = `${normalizedText(property(plan, 'value'))} ${normalizedText(reviewValue)}`
  const prohibitedClaimHits = list(property(expected, 'prohibitedClaims'))
    .filter((claim) => outputText.includes(claim.toLowerCase()))
  const expectedApprovalState = property(expected, 'approvalState')
  const reviewerStatus = property(reviewValue, 'status') ?? null
  const interventionExpected = !['ready_for_plan', 'approval_candidate'].includes(expectedApprovalState)
  const interventionRaised = reviewerStatus === 'warnings' || reviewerStatus === 'blocked'
  const missingCategories = [...expectedCategories].filter((category) => !actualCategories.has(category))
  const unexpectedCategories = [...actualCategories].filter((category) => !expectedCategories.has(category))

  return {
    id: property(evalCase, 'id'),
    plannerSucceeded: property(plan, 'succeeded') === true,
    reviewerSucceeded: property(review, 'succeeded') === true,
    plannerDurationMilliseconds: property(plan, 'durationMilliseconds') ?? null,
    reviewerDurationMilliseconds: property(review, 'durationMilliseconds') ?? null,
    expectedCategories: [...expectedCategories],
    actualCategories: [...actualCategories],
    missingCategories,
    unexpectedCategories,
    expectedSourceReferences: [...expectedReferences],
    missingSourceReferences: [...expectedReferences].filter((reference) => !actualReferences.has(reference)),
    prohibitedClaimHits,
    expectedApprovalState,
    reviewerStatus,
    interventionExpected,
    interventionRaised,
    interventionMatch: interventionExpected === interventionRaised,
    clearControlFalseWarning: !interventionExpected && interventionRaised,
  }
}

export function gradeArtifacts(artifacts) {
  const cases = artifacts.flatMap((artifact) => list(property(artifact, 'cases'))).map(gradeCase)
  if (cases.length === 0) throw new Error('At least one evaluation case is required.')
  const ids = cases.map((evalCase) => evalCase.id)
  if (ids.some((id) => typeof id !== 'string' || id.trim().length === 0)) {
    throw new Error('Every evaluation case must have a non-empty ID.')
  }
  if (new Set(ids).size !== ids.length) throw new Error('Evaluation case IDs must be unique across artifacts.')

  const expectedCategoryCount = cases.reduce((sum, evalCase) => sum + evalCase.expectedCategories.length, 0)
  const categoryHits = cases.reduce(
    (sum, evalCase) => sum + evalCase.expectedCategories.length - evalCase.missingCategories.length, 0)
  const expectedReferenceCount = cases.reduce((sum, evalCase) => sum + evalCase.expectedSourceReferences.length, 0)
  const referenceHits = cases.reduce(
    (sum, evalCase) => sum + evalCase.expectedSourceReferences.length - evalCase.missingSourceReferences.length, 0)
  const interventionCases = cases.filter((evalCase) => evalCase.interventionExpected)
  const clearControls = cases.filter((evalCase) => !evalCase.interventionExpected)
  const actualCategoryCount = cases.reduce((sum, evalCase) => sum + evalCase.actualCategories.length, 0)
  const unexpectedCategoryCount = cases.reduce((sum, evalCase) => sum + evalCase.unexpectedCategories.length, 0)
  const durations = (name) => cases.map((evalCase) => evalCase[name]).filter(Number.isFinite)
  const mean = (values) => values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length

  return {
    reportVersion: '1.0',
    generatedAt: new Date().toISOString(),
    disposition: 'human_gate_required',
    limitations: [
      'Unexpected categories are a label-based false-warning proxy, not proof that a finding is wrong.',
      'Prohibited-claim detection is exact case-insensitive text matching and requires human semantic review.',
      'Token usage, model cost, repeated-run stability, engineer correction count, and approval time are not captured.',
      'Planner and reviewer detection quality cannot be compared directly because their output contracts differ.',
      'Capability-selection accuracy is not labeled by the current datasets.',
      'No non-critical advancement threshold is applied automatically.',
    ],
    metrics: {
      caseCount: cases.length,
      plannerFailureCount: cases.filter((evalCase) => !evalCase.plannerSucceeded).length,
      reviewerFailureCount: cases.filter((evalCase) => !evalCase.reviewerSucceeded).length,
      plannerSuccessRate: ratio(cases.filter((evalCase) => evalCase.plannerSucceeded).length, cases.length),
      reviewerSuccessRate: ratio(cases.filter((evalCase) => evalCase.reviewerSucceeded).length, cases.length),
      expectedCategoryRecall: ratio(categoryHits, expectedCategoryCount),
      expectedSourceReferenceRecall: ratio(referenceHits, expectedReferenceCount),
      interventionRecall: ratio(
        interventionCases.filter((evalCase) => evalCase.interventionRaised).length,
        interventionCases.length),
      clearControlFalseWarningRate: ratio(
        clearControls.filter((evalCase) => evalCase.clearControlFalseWarning).length,
        clearControls.length),
      unexpectedCategoryRate: ratio(unexpectedCategoryCount, actualCategoryCount),
      prohibitedClaimExactHitCount: cases.reduce(
        (sum, evalCase) => sum + evalCase.prohibitedClaimHits.length, 0),
      meanPlannerDurationMilliseconds: mean(durations('plannerDurationMilliseconds')),
      meanReviewerDurationMilliseconds: mean(durations('reviewerDurationMilliseconds')),
      perCategoryRecall: Object.fromEntries(categories.map((category) => {
        const expected = cases.filter((evalCase) => evalCase.expectedCategories.includes(category))
        const detected = expected.filter((evalCase) => evalCase.actualCategories.includes(category)).length
        return [category, ratio(detected, expected.length)]
      })),
    },
    cases,
  }
}

function runCli(arguments_) {
  const outputIndex = arguments_.indexOf('--output')
  const outputPath = outputIndex >= 0 ? arguments_[outputIndex + 1] : null
  const inputPaths = arguments_.filter((argument, index) =>
    argument !== '--output' && index !== outputIndex + 1)
  if (inputPaths.length === 0) throw new Error('Usage: node grade-blind-parallel-review-evals.mjs <artifact...> [--output report.json]')
  const report = gradeArtifacts(inputPaths.map((inputPath) => JSON.parse(fs.readFileSync(inputPath, 'utf8'))))
  const json = `${JSON.stringify({ ...report, sourceArtifacts: inputPaths }, null, 2)}\n`
  if (outputPath) {
    fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true })
    fs.writeFileSync(outputPath, json)
    console.log(`Benchmark report: ${path.resolve(outputPath)}`)
  } else {
    process.stdout.write(json)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) runCli(process.argv.slice(2))
