import { describe, expect, it, vi } from 'vitest'
import { createInvestigationFixture } from '../testFixtures'
import { readInvestigationRunStream } from './investigationSession'

const streamOf = (...chunks: string[]) => new ReadableStream<Uint8Array>({
  start(controller) {
    const encoder = new TextEncoder()
    chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)))
    controller.close()
  },
})

describe('readInvestigationRunStream', () => {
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
})
