export type TInvestigationStatus =
  | 'draft'
  | 'plan_ready'
  | 'approved'
  | 'running'
  | 'awaiting_approval'
  | 'completed'
  | 'cancelled'
  | 'failed'

export interface IInvestigationRecording {
  recordingId: string
  fileName: string
  sizeBytes: number
  durationSeconds: number
  sampleRate: number
  channels: number
  channelMode: string
}

export interface IInvestigationContext {
  product: string | null
  build: string | null
  firmware: string | null
  testCondition: string | null
  acceptanceCriterion: string | null
}

export interface IInvestigationSession {
  investigationId: string
  revision: number
  status: TInvestigationStatus
  question: string
  reference: IInvestigationRecording
  target: IInvestigationRecording
  context: IInvestigationContext
  plan: IInvestigationPlan | null
  steps: IInvestigationStepState[]
  activity: IInvestigationActivityEvent[]
  evidenceReferences: IInvestigationEvidenceReference[]
  limitations: string[]
  compatibilityEvidence: IInvestigationCompatibilityEvidence | null
  levelDynamicsEvidence: IInvestigationLevelDynamicsEvidence | null
  waveformEvidence: IInvestigationWaveformEvidence | null
  spectrumEvidence: IInvestigationSpectrumEvidence | null
  groundedFindings: IInvestigationGroundedFindings | null
  review: IInvestigationReview | null
}

export interface IInvestigationPlan {
  planId: string
  version: string
  fingerprint: string
  objective: string
  steps: IInvestigationPlanStep[]
}

export interface IInvestigationPlanStep {
  stepId: string
  order: number
  title: string
  purpose: string
  capabilityId: string
  capabilityLabel: string
  requiredEvidence: string[]
  completionCriteria: string[]
  costClass: string
  requiresApproval: boolean
}

export interface IInvestigationStepState {
  stepId: string
  status: string
  evidenceIds: string[]
}

export interface IInvestigationActivityEvent {
  sequence: number
  intent: string
  action: string
  status: string
  evidenceIds: string[]
  limitations: string[]
}

export interface IInvestigationEvidenceReference {
  evidenceId: string
  evidenceType: string
  scope: string
  provenanceFingerprint: string
}

export interface IInvestigationCompatibilityEvidence {
  evidenceId: string
  evidenceType: string
  scope: string
  status: string
  recordingPair: {
    referenceRecordingId: string
    referenceFileName: string
    targetRecordingId: string
    targetFileName: string
  }
  checks: Array<{
    code: string
    status: string
    label: string
    detail: string
  }>
  limitations: string[]
  provenance: {
    contractVersion: string
    recordingAAlgorithm: string
    recordingAFingerprint: string
    recordingBAlgorithm: string
    recordingBFingerprint: string
    implementationId: string
    implementationVersion: string
    applicationBuildVersion: string
    decoderId: string
    decoderVersion: string
    parameterFingerprint: string
    evidenceFingerprint: string
    limitations: string[]
  }
}

export interface IInvestigationLevelDynamicsEvidence {
  evidenceId: string
  evidenceType: string
  scope: string
  differenceConvention: string
  observations: Array<{
    referenceSignalId: string
    referenceDisplayName: string
    targetSignalId: string
    targetDisplayName: string
    peakAmplitudeReference: number
    peakAmplitudeTarget: number
    peakAmplitudeDelta: number
    rmsAmplitudeReference: number
    rmsAmplitudeTarget: number
    rmsAmplitudeDelta: number
    crestFactorReference: number
    crestFactorTarget: number
    crestFactorDelta: number
    clippingSampleCountReference: number
    clippingSampleCountTarget: number
    clippingSampleCountDelta: number
  }>
  aggregateMetrics: Array<{
    metricKey: string
    unit: string
    comparedPairCount: number
    missingValueCount: number
    meanDifference: number
    medianDifference: number
    minimumDifference: number
    maximumDifference: number
    spread: number
  }>
  methods: Array<{
    metricKey: string
    label: string
    unit: string
    methodId: string
    methodVersion: string
    definition: string
  }>
  limitations: string[]
  provenance: IInvestigationCompatibilityEvidence['provenance']
}

export interface IInvestigationWaveformEvidence {
  evidenceId: string
  evidenceType: string
  scope: string
  binCount: number
  amplitudeUnit: string
  methodId: string
  methodVersion: string
  signalPairs: Array<{
    referenceSignalId: string
    referenceDisplayName: string
    targetSignalId: string
    targetDisplayName: string
    durationSeconds: number
  }>
  limitations: string[]
  provenance: IInvestigationCompatibilityEvidence['provenance']
}

export interface ITimeWaveformResponse {
  requestedBinCount: number
  selectedSignals: Array<{
    signalId: string
    recordingId: string
    recordingFileName: string
    displayName: string
    durationSeconds: number
    sampleRate: number
    channelIndex: number
    amplitudeUnit: string
    isCalibrated: boolean
    bins: number[][]
  }>
  failedFiles: string[]
}

export interface IInvestigationSpectrumEvidence {
  evidenceId: string
  evidenceType: string
  scope: string
  requestedBinCount: number
  requestedFftSize: number
  actualFftLength: number
  frequencyResolutionHz: number
  window: string
  spectrumType: string
  amplitudeUnit: string
  signalPairs: Array<{
    referenceSignalId: string
    referenceDisplayName: string
    targetSignalId: string
    targetDisplayName: string
    maximumFrequencyHz: number
  }>
  findings: Array<{
    signalId: string
    recordingRole: string
    category: string
    severity: string
    label: string
    detail: string | null
  }>
  limitations: string[]
  provenance: IInvestigationCompatibilityEvidence['provenance']
}

export interface IInvestigationFindingStatement {
  text: string
  evidenceIds: string[]
}

export interface IInvestigationGroundedFindings {
  synthesisStatus: 'available' | 'unavailable'
  answer: IInvestigationFindingStatement | null
  keyFindings: IInvestigationFindingStatement[]
  observed: IInvestigationFindingStatement[]
  nextActions: IInvestigationFindingStatement[]
  primaryEvidenceIds: string[]
  limitations: string[]
}

export type TInvestigationVerdict =
  | 'accept'
  | 'needs_investigation'
  | 'reject'
  | 'no_decision'

export type TInvestigationAssessmentAgreement =
  | 'not_reviewed'
  | 'agree'
  | 'partially_agree'
  | 'disagree'

export interface IInvestigationReview {
  verdict: TInvestigationVerdict
  reviewerNote: string | null
  assessmentAgreement: TInvestigationAssessmentAgreement
  assessmentNote: string | null
}

export interface IFrequencySpectrumResponse {
  requestedBinCount: number
  selectedSignals: Array<{
    signalId: string
    recordingId: string
    recordingFileName: string
    displayName: string
    durationSeconds: number
    sampleRate: number
    channelIndex: number
    amplitudeUnit: string
    isCalibrated: boolean
    points: Array<{
      frequencyHz: number
      value: number
    }>
  }>
  xAxis: {
    unit: string
    minimum: number
    maximum: number
    ticks: number[]
  }
  yAxis: {
    unit: string
    minimum: number
    maximum: number
    ticks: number[]
  }
  analysis: {
    method: string
    window: string
    overlapPercent: number
    fftLength: number
    frequencyResolutionHz: number
    averagingMode: string
    spectrumType: string
    amplitudeUnit: string
    isCalibrated: boolean
  }
  failedFiles: string[]
}

export interface IInvestigationRunEnvelope {
  eventType: 'activity' | 'result' | 'error'
  activity?: IInvestigationActivityEvent
  investigation?: IInvestigationSession
  message?: string
}

export interface IPutInvestigationRequest {
  question: string
  referenceRecordingId: string
  targetRecordingId: string
  product: string | null
  build: string | null
  firmware: string | null
  testCondition: string | null
  acceptanceCriterion: string | null
}
