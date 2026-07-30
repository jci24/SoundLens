import { AlertTriangle, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getInvestigationWaveform } from '../services/investigationSession'
import type {
  IInvestigationWaveformEvidence,
  ITimeWaveformResponse,
} from '../types'
import './InvestigationWaveformChart.scss'

interface IInvestigationWaveformChartProps {
  evidence: IInvestigationWaveformEvidence
}

const WIDTH = 720
const HEIGHT = 220
const PADDING_X = 42
const PADDING_Y = 22

const envelopePoints = (bins: number[][]) => {
  const width = WIDTH - PADDING_X * 2
  const height = HEIGHT - PADDING_Y * 2
  const x = (index: number) =>
    PADDING_X + (bins.length <= 1 ? 0 : (index / (bins.length - 1)) * width)
  const y = (amplitude: number) =>
    PADDING_Y + ((1 - Math.max(-1, Math.min(1, amplitude))) / 2) * height
  const upper = bins.map((bin, index) => `${x(index)},${y(bin[1] ?? bin[0] ?? 0)}`)
  const lower = bins
    .map((bin, index) => `${x(index)},${y(bin[0] ?? 0)}`)
    .reverse()
  return [...upper, ...lower].join(' ')
}

const formatDuration = (durationSeconds: number) =>
  durationSeconds < 1
    ? `${Math.round(durationSeconds * 1000)} ms`
    : `${durationSeconds.toFixed(durationSeconds < 10 ? 2 : 1)} s`

const InvestigationWaveformChart = ({ evidence }: IInvestigationWaveformChartProps) => {
  const [waveform, setWaveform] = useState<ITimeWaveformResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getInvestigationWaveform(evidence)
      .then((response) => {
        if (active) setWaveform(response)
      })
      .catch((caughtError) => {
        if (active) {
          setError(caughtError instanceof Error
            ? caughtError.message
            : 'Waveform evidence could not be restored.')
        }
      })
    return () => {
      active = false
    }
  }, [evidence])

  const signals = useMemo(
    () => new Map(waveform?.selectedSignals.map((signal) => [signal.signalId, signal]) ?? []),
    [waveform]
  )

  if (error) {
    return (
      <div className="investigation-waveform__state" role="alert">
        <AlertTriangle aria-hidden="true" size={16} />
        <p>{error}</p>
      </div>
    )
  }

  if (!waveform) {
    return (
      <div aria-live="polite" className="investigation-waveform__state">
        <LoaderCircle aria-hidden="true" className="investigation-waveform__spinner" size={16} />
        <p>Restoring backend-computed waveform bins…</p>
      </div>
    )
  }

  return (
    <div className="investigation-waveform">
      {evidence.signalPairs.map((pair) => {
        const reference = signals.get(pair.referenceSignalId)
        const target = signals.get(pair.targetSignalId)
        if (!reference || !target) return null
        return (
          <section key={`${pair.referenceSignalId}-${pair.targetSignalId}`}>
            <header>
              <strong>{pair.referenceDisplayName} / {pair.targetDisplayName}</strong>
              <span className="sl-data">{formatDuration(pair.durationSeconds)}</span>
            </header>
            <div className="investigation-waveform__legend" aria-label="Waveform legend">
              <span><i className="investigation-waveform__swatch investigation-waveform__swatch--reference" />Reference</span>
              <span><i className="investigation-waveform__swatch investigation-waveform__swatch--target" />Target</span>
            </div>
            <svg
              aria-label={`Reference and target normalized waveform envelopes for ${pair.referenceDisplayName} and ${pair.targetDisplayName}`}
              className="investigation-waveform__chart"
              role="img"
              tabIndex={0}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            >
              <line className="investigation-waveform__axis" x1={PADDING_X} x2={WIDTH - PADDING_X} y1={HEIGHT / 2} y2={HEIGHT / 2} />
              <line className="investigation-waveform__axis" x1={PADDING_X} x2={PADDING_X} y1={PADDING_Y} y2={HEIGHT - PADDING_Y} />
              <text x={8} y={PADDING_Y + 4}>+1</text>
              <text x={18} y={HEIGHT / 2 + 4}>0</text>
              <text x={8} y={HEIGHT - PADDING_Y + 4}>−1</text>
              <text x={PADDING_X} y={HEIGHT - 3}>0</text>
              <text textAnchor="end" x={WIDTH - PADDING_X} y={HEIGHT - 3}>{formatDuration(pair.durationSeconds)}</text>
              <polygon
                className="investigation-waveform__envelope investigation-waveform__envelope--reference"
                points={envelopePoints(reference.bins)}
              />
              <polygon
                className="investigation-waveform__envelope investigation-waveform__envelope--target"
                points={envelopePoints(target.bins)}
              />
            </svg>
          </section>
        )
      })}
    </div>
  )
}

export { InvestigationWaveformChart }
