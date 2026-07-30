import { API_BASE_URL } from '../../../common/api/config'
import type {
  IInvestigationActivityEvent,
  IFrequencySpectrumResponse,
  IInvestigationRunEnvelope,
  IInvestigationSpectrumEvidence,
  IInvestigationSession,
  IInvestigationWaveformEvidence,
  ITimeWaveformResponse,
  IPutInvestigationRequest,
  TInvestigationVerdict,
} from '../types'

const readError = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => null)
  if (Array.isArray(body?.errors)) {
    return body.errors
      .map((error: { reason?: string }) => error.reason)
      .filter(Boolean)
      .join('. ') || fallback
  }

  if (body?.errors && typeof body.errors === 'object') {
    return Object.values(body.errors)
      .flatMap((error) => (Array.isArray(error) ? error : [error]))
      .filter((error): error is string => typeof error === 'string')
      .join('. ') || fallback
  }

  return typeof body?.message === 'string' ? body.message : fallback
}

export const getCurrentInvestigation = async (): Promise<IInvestigationSession | null> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current`)
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(await readError(response, 'The current investigation could not be restored.'))
  }

  return response.json() as Promise<IInvestigationSession>
}

export const putCurrentInvestigation = async (
  request: IPutInvestigationRequest
): Promise<IInvestigationSession> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    throw new Error(await readError(response, 'The investigation draft could not be saved.'))
  }

  return response.json() as Promise<IInvestigationSession>
}

let pendingPlanRequest: {
  revision: number
  promise: Promise<IInvestigationSession>
} | null = null

export const generateInvestigationPlan = (
  revision: number,
  onActivity: (activity: IInvestigationActivityEvent) => void = () => undefined
): Promise<IInvestigationSession> => {
  if (pendingPlanRequest?.revision === revision) {
    return pendingPlanRequest.promise
  }

  const promise = streamInvestigationRequest(
    '/api/investigations/current/plan/stream',
    { revision },
    onActivity
  ).finally(() => {
    if (pendingPlanRequest?.promise === promise) {
      pendingPlanRequest = null
    }
  })

  pendingPlanRequest = { revision, promise }
  return promise
}

export const updateInvestigationPlan = async (
  revision: number,
  planFingerprint: string,
  capabilityIds: string[]
): Promise<IInvestigationSession> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current/plan`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision, planFingerprint, capabilityIds }),
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'The investigation plan could not be updated.'))
  }
  return response.json() as Promise<IInvestigationSession>
}

export const getInvestigationWaveform = async (
  evidence: IInvestigationWaveformEvidence
): Promise<ITimeWaveformResponse> => {
  const signalIds = evidence.signalPairs.flatMap((pair) => [
    pair.referenceSignalId,
    pair.targetSignalId,
  ])
  const response = await fetch(`${API_BASE_URL}/api/waveforms/time`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      binCount: evidence.binCount,
      signalIds,
      startTimeSeconds: null,
      endTimeSeconds: null,
    }),
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'Waveform evidence could not be restored.'))
  }

  const waveform = await response.json() as ITimeWaveformResponse
  const returnedIds = new Set(waveform.selectedSignals.map((signal) => signal.signalId))
  if (
    waveform.requestedBinCount !== evidence.binCount ||
    signalIds.some((signalId) => !returnedIds.has(signalId)) ||
    waveform.selectedSignals.some((signal) => !Array.isArray(signal.bins) || signal.bins.length === 0)
  ) {
    throw new Error('Waveform evidence no longer matches the approved investigation descriptor.')
  }
  return waveform
}

export const getInvestigationSpectrum = async (
  evidence: IInvestigationSpectrumEvidence
): Promise<IFrequencySpectrumResponse> => {
  const signalIds = evidence.signalPairs.flatMap((pair) => [
    pair.referenceSignalId,
    pair.targetSignalId,
  ])
  const response = await fetch(`${API_BASE_URL}/api/spectra/frequency`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      binCount: evidence.requestedBinCount,
      fftSize: evidence.requestedFftSize,
      signalIds,
      startTimeSeconds: null,
      endTimeSeconds: null,
    }),
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'Spectrum evidence could not be restored.'))
  }

  const spectrum = await response.json() as IFrequencySpectrumResponse
  const returnedIds = new Set(spectrum.selectedSignals.map((signal) => signal.signalId))
  if (
    spectrum.requestedBinCount !== evidence.requestedBinCount ||
    spectrum.analysis.fftLength !== evidence.actualFftLength ||
    spectrum.analysis.window !== evidence.window ||
    spectrum.analysis.amplitudeUnit !== evidence.amplitudeUnit ||
    signalIds.some((signalId) => !returnedIds.has(signalId)) ||
    spectrum.selectedSignals.some((signal) => !Array.isArray(signal.points) || signal.points.length === 0)
  ) {
    throw new Error('Spectrum evidence no longer matches the approved investigation descriptor.')
  }
  return spectrum
}

export const approveInvestigationPlan = async (
  revision: number,
  planFingerprint: string
): Promise<IInvestigationSession> => postInvestigation(
  '/api/investigations/current/approve',
  { revision, planFingerprint }
)

export const putInvestigationReview = async (
  revision: number,
  verdict: TInvestigationVerdict,
  reviewerNote: string
): Promise<IInvestigationSession> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current/review`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision, verdict, reviewerNote }),
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'The engineer review could not be saved.'))
  }
  return response.json() as Promise<IInvestigationSession>
}

export interface IInvestigationDownload {
  fileName: string
  blob: Blob
}

export const exportInvestigationMarkdown = async (): Promise<IInvestigationDownload> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current/export/markdown`)
  if (!response.ok) {
    throw new Error(await readError(response, 'The Markdown report could not be exported.'))
  }
  const payload = await response.json() as { fileName: string; markdown: string }
  return {
    fileName: payload.fileName,
    blob: new Blob([payload.markdown], { type: 'text/markdown;charset=utf-8' }),
  }
}

export const exportInvestigationPdf = async (): Promise<IInvestigationDownload> => {
  const response = await fetch(`${API_BASE_URL}/api/investigations/current/export/pdf`)
  if (!response.ok) {
    throw new Error(await readError(response, 'The PDF report could not be exported.'))
  }
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const encodedName = disposition.match(/filename\\*=UTF-8''([^;]+)/i)?.[1]
  const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1]
  return {
    fileName: encodedName
      ? decodeURIComponent(encodedName)
      : plainName ?? 'soundlens-investigation.pdf',
    blob: await response.blob(),
  }
}

export const streamInvestigationRun = async (
  revision: number,
  planFingerprint: string,
  onActivity: (activity: IInvestigationActivityEvent) => void,
  signal?: AbortSignal
): Promise<IInvestigationSession> => {
  return streamInvestigationRequest(
    '/api/investigations/current/run',
    { revision, planFingerprint },
    onActivity,
    signal
  )
}

const streamInvestigationRequest = async (
  path: string,
  body: object,
  onActivity: (activity: IInvestigationActivityEvent) => void,
  signal?: AbortSignal
): Promise<IInvestigationSession> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'The investigation request could not be started.'))
  }
  if (!response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) {
    throw new Error('The investigation run stream was unavailable.')
  }

  return readInvestigationRunStream(response.body, onActivity)
}

export const readInvestigationRunStream = async (
  stream: ReadableStream<Uint8Array>,
  onActivity: (activity: IInvestigationActivityEvent) => void
): Promise<IInvestigationSession> => {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let result: IInvestigationSession | null = null

  const consume = (eventText: string) => {
    const data = eventText
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n')
    if (!data) return

    let envelope: IInvestigationRunEnvelope
    try {
      envelope = JSON.parse(data) as IInvestigationRunEnvelope
    } catch {
      throw new Error('The investigation stream returned malformed activity.')
    }

    if (envelope.eventType === 'activity' && isActivity(envelope.activity)) {
      onActivity(envelope.activity)
      return
    }
    if (envelope.eventType === 'result' && envelope.investigation) {
      result = envelope.investigation
      return
    }
    if (envelope.eventType === 'error') {
      throw new Error(envelope.message || 'Compatibility execution failed.')
    }
    throw new Error('The investigation stream returned an invalid event.')
  }

  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n')
      let boundary = buffer.indexOf('\n\n')
      while (boundary >= 0) {
        consume(buffer.slice(0, boundary))
        buffer = buffer.slice(boundary + 2)
        boundary = buffer.indexOf('\n\n')
      }
      if (done) break
    }
    if (buffer.trim()) consume(buffer)
  } finally {
    reader.releaseLock()
  }

  if (!result) throw new Error('The investigation stream ended before a result was available.')
  return result
}

const postInvestigation = async (
  path: string,
  body: object
): Promise<IInvestigationSession> => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    throw new Error(await readError(response, 'The investigation could not be updated.'))
  }
  return response.json() as Promise<IInvestigationSession>
}

const isActivity = (
  value: IInvestigationActivityEvent | undefined
): value is IInvestigationActivityEvent =>
  Boolean(value) &&
  Number.isInteger(value?.sequence) &&
  typeof value?.intent === 'string' &&
  typeof value?.action === 'string' &&
  typeof value?.status === 'string' &&
  Array.isArray(value?.evidenceIds) &&
  Array.isArray(value?.limitations)
