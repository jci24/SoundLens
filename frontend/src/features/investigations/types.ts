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
