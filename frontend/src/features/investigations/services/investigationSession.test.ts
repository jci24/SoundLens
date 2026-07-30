import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInvestigationFixture } from '../testFixtures'
import {
  generateInvestigationPlan,
  getInvestigationWaveform,
  readInvestigationRunStream,
} from './investigationSession'

const streamOf = (...chunks: string[]) => new ReadableStream<Uint8Array>({
  start(controller) {
    const encoder = new TextEncoder()
    chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)))
    controller.close()
  },
})

describe('readInvestigationRunStream', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('emits public activity and returns the final investigation snapshot', async () => {
    const activity = {
      sequence: 3,
      intent: 'Execute the approved compatibility step.',
      action: 'Resolved deterministic evidence.',
      status: 'completed',
      evidenceIds: ['E-01'],
      limitations: [],
    }
    const completed = createInvestigationFixture({ status: 'completed' })
    const onActivity = vi.fn()
    const stream = streamOf(
      `data: ${JSON.stringify({ eventType: 'activity', activity })}\n\n`,
      `data: ${JSON.stringify({ eventType: 'result', investigation: completed })}\n\n`
    )

    const result = await readInvestigationRunStream(stream, onActivity)

    expect(onActivity).toHaveBeenCalledWith(activity)
    expect(result.status).toBe('completed')
  })

  it('rejects malformed stream data', async () => {
    await expect(readInvestigationRunStream(
      streamOf('data: not-json\n\n'),
      vi.fn()
    )).rejects.toThrow(/malformed activity/i)
  })

  it('shares one in-flight plan request for the same investigation revision', async () => {
    const planned = createInvestigationFixture()
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'Content-Type': 'text/event-stream' }),
      body: streamOf(`data: ${JSON.stringify({ eventType: 'result', investigation: planned })}\n\n`),
    })
    vi.stubGlobal('fetch', fetchMock)

    const [first, second] = await Promise.all([
      generateInvestigationPlan(4),
      generateInvestigationPlan(4),
    ])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(first).toEqual(planned)
    expect(second).toEqual(planned)
  })

  it('requests exact waveform descriptors and rejects incomplete backend evidence', async () => {
    const evidence = {
      evidenceId: 'E-03',
      evidenceType: 'waveform',
      scope: 'full_duration',
      binCount: 1200,
      amplitudeUnit: 'normalized_fs',
      methodId: 'waveform-envelope',
      methodVersion: '1',
      signalPairs: [{
        referenceSignalId: 'reference-1',
        referenceDisplayName: 'Channel 1',
        targetSignalId: 'target-1',
        targetDisplayName: 'Channel 1',
        durationSeconds: 1,
      }],
      limitations: [],
      provenance: {
        contractVersion: 'v1',
        recordingAAlgorithm: 'sha256',
        recordingAFingerprint: 'a',
        recordingBAlgorithm: 'sha256',
        recordingBFingerprint: 'b',
        implementationId: 'soundlens',
        implementationVersion: '1',
        applicationBuildVersion: 'test',
        decoderId: 'wav',
        decoderVersion: '1',
        parameterFingerprint: 'parameters',
        evidenceFingerprint: 'evidence',
        limitations: [],
      },
    }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        requestedBinCount: 1200,
        selectedSignals: [{ signalId: 'reference-1', bins: [[-1, 1]] }],
        failedFiles: [],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getInvestigationWaveform(evidence)).rejects.toThrow(/approved investigation descriptor/i)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      binCount: 1200,
      signalIds: ['reference-1', 'target-1'],
      startTimeSeconds: null,
      endTimeSeconds: null,
    })
  })
})
