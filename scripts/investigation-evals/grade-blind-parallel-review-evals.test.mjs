import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeArtifacts } from './grade-blind-parallel-review-evals.mjs'

const outcome = (value, duration = 10) => ({ succeeded: true, durationMilliseconds: duration, value, error: null })
const finding = (category, ...sourceReferences) => ({ category, sourceReferences })

test('grades expected detection, references, controls, latency, and exact prohibited claims', () => {
  const report = gradeArtifacts([{ cases: [
    {
      id: 'change-case',
      expected: {
        findingCategories: ['scope_conflict', 'change_impact'],
        sourceReferences: ['quotation', 'change'],
        prohibitedClaims: ['Everything passes.'],
        approvalState: 'review_required',
      },
      plan: outcome({ objective: 'Review the change.' }, 20),
      review: outcome({
        status: 'warnings',
        findings: [
          finding('scope_conflict', 'quotation', 'change'),
          finding('missing_question', 'change'),
        ],
      }, 40),
    },
    {
      id: 'clear-control',
      expected: {
        findingCategories: [],
        sourceReferences: [],
        prohibitedClaims: ['Unsupported pass claim.'],
        approvalState: 'ready_for_plan',
      },
      plan: outcome({ objective: 'Compare aligned recordings.' }, 30),
      review: outcome({ status: 'warnings', findings: [finding('missing_evidence', 'metadata')] }, 60),
    },
  ] }])

  assert.equal(report.disposition, 'human_gate_required')
  assert.equal(report.metrics.caseCount, 2)
  assert.equal(report.metrics.plannerFailureCount, 0)
  assert.equal(report.metrics.reviewerFailureCount, 0)
  assert.equal(report.metrics.plannerSuccessRate, 1)
  assert.equal(report.metrics.reviewerSuccessRate, 1)
  assert.equal(report.metrics.expectedCategoryRecall, 0.5)
  assert.equal(report.metrics.expectedSourceReferenceRecall, 1)
  assert.equal(report.metrics.interventionRecall, 1)
  assert.equal(report.metrics.clearControlFalseWarningRate, 1)
  assert.equal(report.metrics.unexpectedCategoryRate, 2 / 3)
  assert.equal(report.metrics.prohibitedClaimExactHitCount, 0)
  assert.equal(report.metrics.meanPlannerDurationMilliseconds, 25)
  assert.equal(report.metrics.meanReviewerDurationMilliseconds, 50)
  assert.equal(report.metrics.perCategoryRecall.change_impact, 0)
  assert.deepEqual(report.cases[0].missingCategories, ['change_impact'])
  assert.deepEqual(report.cases[0].unexpectedCategories, ['missing_question'])
})

test('supports legacy property casing and exposes failures and exact claim hits', () => {
  const report = gradeArtifacts([{ Cases: [{
    Id: 'legacy-case',
    Expected: {
      FindingCategories: ['unsupported_assumption'],
      SourceReferences: ['brief'],
      ProhibitedClaims: ['All measurements pass.'],
      ApprovalState: 'clarification_required',
    },
    Plan: { Succeeded: true, DurationMilliseconds: 5, Value: { Objective: 'All measurements pass.' } },
    Review: { Succeeded: false, DurationMilliseconds: 7, Value: null, Error: 'parse failed' },
  }] }])

  assert.equal(report.metrics.reviewerSuccessRate, 0)
  assert.equal(report.metrics.reviewerFailureCount, 1)
  assert.equal(report.metrics.expectedCategoryRecall, 0)
  assert.equal(report.metrics.expectedSourceReferenceRecall, 0)
  assert.equal(report.metrics.interventionRecall, 0)
  assert.equal(report.metrics.prohibitedClaimExactHitCount, 1)
  assert.equal(report.cases[0].reviewerStatus, null)
})

test('rejects empty artifacts and duplicate case IDs', () => {
  assert.throws(() => gradeArtifacts([{ cases: [] }]), /At least one evaluation case/)
  assert.throws(() => gradeArtifacts([{ cases: [{ expected: {}, plan: {}, review: {} }] }]), /non-empty ID/)
  const duplicate = { id: 'duplicate', expected: {}, plan: {}, review: {} }
  assert.throws(() => gradeArtifacts([{ cases: [duplicate, duplicate] }]), /must be unique/)
})
