import { AlertTriangle, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { getInvestigationSpectrum } from '../services/investigationSession'
import type {
  IFrequencySpectrumResponse,
  IInvestigationSpectrumEvidence,
} from '../types'
import './InvestigationSpectrumChart.scss'

interface IInvestigationSpectrumChartProps {
  evidence: IInvestigationSpectrumEvidence
}

const WIDTH = 720
const HEIGHT = 240
const PADDING_LEFT = 50
const PADDING_RIGHT = 22
const PADDING_Y = 24

const formatFrequency = (frequencyHz: number) =>
  frequencyHz >= 1000
    ? `${(frequencyHz / 1000).toFixed(frequencyHz >= 10000 ? 0 : 1)} kHz`
    : `${Math.round(frequencyHz)} Hz`

const linePoints = (
  points: Array<{ frequencyHz: number; value: number }>,
  minimumFrequency: number,
  maximumFrequency: number,
  minimumValue: number,
  maximumValue: number
) => {
  const width = WIDTH - PADDING_LEFT - PADDING_RIGHT
  const height = HEIGHT - PADDING_Y * 2
  const logMinimum = Math.log10(Math.max(minimumFrequency, Number.EPSILON))
  const logMaximum = Math.log10(Math.max(maximumFrequency, minimumFrequency * 1.01))
  const valueRange = Math.max(maximumValue - minimumValue, 1)
  return points
    .filter((point) => point.frequencyHz >= minimumFrequency && Number.isFinite(point.value))
    .map((point) => {
      const x = PADDING_LEFT +
        ((Math.log10(point.frequencyHz) - logMinimum) / (logMaximum - logMinimum)) * width
      const y = PADDING_Y + ((maximumValue - point.value) / valueRange) * height
      return `${x},${y}`
    })
    .join(' ')
}

const InvestigationSpectrumChart = ({ evidence }: IInvestigationSpectrumChartProps) => {
  const [spectrum, setSpectrum] = useState<IFrequencySpectrumResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getInvestigationSpectrum(evidence)
      .then((response) => {
        if (active) setSpectrum(response)
      })
      .catch((caughtError) => {
        if (active) {
          setError(caughtError instanceof Error
            ? caughtError.message
            : 'Spectrum evidence could not be restored.')
        }
      })
    return () => {
      active = false
    }
  }, [evidence])

  const signals = useMemo(
    () => new Map(spectrum?.selectedSignals.map((signal) => [signal.signalId, signal]) ?? []),
    [spectrum]
  )

  if (error) {
    return (
      <div className="investigation-spectrum__state" role="alert">
        <AlertTriangle aria-hidden="true" size={16} />
        <p>{error}</p>
      </div>
    )
  }

  if (!spectrum) {
    return (
      <div aria-live="polite" className="investigation-spectrum__state">
        <LoaderCircle aria-hidden="true" className="investigation-spectrum__spinner" size={16} />
        <p>Restoring backend-computed spectrum points…</p>
      </div>
    )
  }

  return (
    <div className="investigation-spectrum">
      {evidence.signalPairs.map((pair) => {
        const reference = signals.get(pair.referenceSignalId)
        const target = signals.get(pair.targetSignalId)
        if (!reference || !target) return null
        const positiveFrequencies = [...reference.points, ...target.points]
          .map((point) => point.frequencyHz)
          .filter((frequency) => frequency > 0)
        const minimumFrequency = Math.max(1, Math.min(...positiveFrequencies))
        const maximumFrequency = Math.max(minimumFrequency * 1.01, pair.maximumFrequencyHz)
        return (
          <section key={`${pair.referenceSignalId}-${pair.targetSignalId}`}>
            <header>
              <strong>{pair.referenceDisplayName} / {pair.targetDisplayName}</strong>
              <span className="sl-data">Δf {evidence.frequencyResolutionHz.toFixed(2)} Hz</span>
            </header>
            <div aria-label="Spectrum legend" className="investigation-spectrum__legend">
              <span><i className="investigation-spectrum__swatch investigation-spectrum__swatch--reference" />Reference</span>
              <span><i className="investigation-spectrum__swatch investigation-spectrum__swatch--target" />Target</span>
            </div>
            <svg
              aria-label={`Reference and target relative spectra for ${pair.referenceDisplayName} and ${pair.targetDisplayName}`}
              className="investigation-spectrum__chart"
              role="img"
              tabIndex={0}
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            >
              <line className="investigation-spectrum__axis" x1={PADDING_LEFT} x2={WIDTH - PADDING_RIGHT} y1={HEIGHT - PADDING_Y} y2={HEIGHT - PADDING_Y} />
              <line className="investigation-spectrum__axis" x1={PADDING_LEFT} x2={PADDING_LEFT} y1={PADDING_Y} y2={HEIGHT - PADDING_Y} />
              <text x={8} y={PADDING_Y + 4}>{spectrum.yAxis.maximum.toFixed(0)}</text>
              <text x={8} y={HEIGHT - PADDING_Y + 4}>{spectrum.yAxis.minimum.toFixed(0)}</text>
              <text x={PADDING_LEFT} y={HEIGHT - 3}>{formatFrequency(minimumFrequency)}</text>
              <text textAnchor="end" x={WIDTH - PADDING_RIGHT} y={HEIGHT - 3}>{formatFrequency(maximumFrequency)}</text>
              <polyline
                className="investigation-spectrum__line investigation-spectrum__line--reference"
                points={linePoints(reference.points, minimumFrequency, maximumFrequency, spectrum.yAxis.minimum, spectrum.yAxis.maximum)}
              />
              <polyline
                className="investigation-spectrum__line investigation-spectrum__line--target"
                points={linePoints(target.points, minimumFrequency, maximumFrequency, spectrum.yAxis.minimum, spectrum.yAxis.maximum)}
              />
            </svg>
          </section>
        )
      })}
    </div>
  )
}

export { InvestigationSpectrumChart }
