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
