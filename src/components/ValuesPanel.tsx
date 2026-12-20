import type { StudioOptions } from '../app/useStudio.ts'
import type { StudyRun } from '../engine/api.ts'
import { percent } from '../lib/format.ts'
import { bandLightness, GRAY_FOR_L, MAX_BANDS, MIN_BANDS } from '../lib/studyRender.ts'
import { valueVerdict } from '../lib/verdicts.ts'
import { BackgroundSwitch } from './BackgroundSwitch.tsx'
import { Segmented } from './Segmented.tsx'
import { StudyStatus } from './StudyStatus.tsx'

/** 0 means smooth grayscale; 2–5 are notan bands. */
export type BandSetting = 0 | 2 | 3 | 4 | 5

const BAND_OPTIONS: { value: BandSetting; label: string }[] = [
  { value: 0, label: 'Smooth' },
  ...Array.from({ length: MAX_BANDS - MIN_BANDS + 1 }, (_, i) => {
    const n = (MIN_BANDS + i) as BandSetting
    return { value: n, label: String(n) }
  }),
]

interface Props {
  study: StudyRun | null
  loading: boolean
  error: string | null
  bands: BandSetting
  bandShares: number[]
  options: StudioOptions
  onBands: (bands: BandSetting) => void
  onOptions: (patch: Partial<StudioOptions>) => void
}

const bandName = (i: number, n: number) => (i === 0 ? 'Darkest' : i === n - 1 ? 'Lightest' : n === 3 ? 'Middle' : `Band ${i + 1}`)

export function ValuesPanel({ study, loading, error, bands, bandShares, options, onBands, onOptions }: Props) {
  const values = study?.values
  const verdict = values ? valueVerdict(values) : null
  const peak = values ? Math.max(...values.histogram, 1e-9) : 1

  return (
    <section aria-labelledby="values-heading" className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)] p-inset">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="values-heading" className="font-semibold">
          Values
        </h2>
        <StudyStatus loading={loading} study={study} />
      </div>

      {error && <p className="text-danger">{error}</p>}

      <div className="flex flex-col gap-1.5">
        <span className="text-text-dim">Bands</span>
        <Segmented options={BAND_OPTIONS} value={bands} onChange={onBands} label="Value bands" />
        <p className="text-[0.92em] text-text-faint">
          {bands ? `Notan: the image cut into ${bands} equal steps of lightness.` : 'Grayscale by perceived lightness (OKLab L).'}
        </p>
      </div>

      {/* Histogram: how much of the image sits at each lightness, dark to light. */}
      <figure className="flex flex-col gap-1">
        <div
          role="img"
          aria-label={
            values && verdict
              ? `Value histogram. ${verdict.title}. ${verdict.detail}`
              : 'Value histogram, loading'
          }
          className="relative flex h-[clamp(48px,9vh,80px)] items-end gap-px"
        >
          {values
            ? values.histogram.map((share, i) => (
                <span key={i} className="flex-1 bg-text-dim" style={{ height: `${(share / peak) * 100}%`, minHeight: share > 0 ? 1 : 0 }} />
              ))
            : <span className="h-full flex-1 bg-surface-2" />}
          {values && (
            <span
              className="absolute inset-y-0 w-px bg-focus"
              style={{ left: `${values.mean * 100}%` }}
              title={`Average L ${Math.round(values.mean * 100)}`}
            />
          )}
          {bands > 0 &&
            Array.from({ length: bands - 1 }, (_, i) => (
              <span
                key={i}
                className="absolute inset-y-0 border-l border-dashed border-text-faint"
                style={{ left: `${((i + 1) / bands) * 100}%` }}
              />
            ))}
        </div>
        <div className="h-1.5 bg-linear-to-r from-[#000] to-[#fff]" aria-hidden="true" />
        <figcaption className="flex justify-between text-[0.85em] text-text-faint">
          <span>Dark</span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-px bg-focus" /> average
          </span>
          <span>Light</span>
        </figcaption>
      </figure>

      {verdict && (
        <div className="flex flex-col gap-0.5" aria-live="polite">
          <p className="font-medium">{verdict.title}</p>
          <p className="text-text-dim">{verdict.detail}</p>
        </div>
      )}

      {bands > 0 && study && (
        <ul aria-label="Share of each value band" className="flex flex-col gap-[calc(var(--spacing-row)*0.6)]">
          {bandShares.map((share, i) => (
            <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3">
              <span
                className="size-[clamp(18px,3vh,24px)] ring-1 ring-line"
                style={{ backgroundColor: `rgb(${Array(3).fill(GRAY_FOR_L[bandLightness(i, bands)]).join(',')})` }}
              />
              <span className="flex min-w-0 items-baseline gap-2">
                <span>{bandName(i, bands)}</span>
                <span className="truncate font-mono text-[0.85em] text-text-faint">
                  L {Math.round((i / bands) * 100)}–{Math.round(((i + 1) / bands) * 100)}
                </span>
              </span>
              <span className="font-mono text-[0.92em] text-text-dim">{percent(share)}</span>
            </li>
          ))}
        </ul>
      )}

      <BackgroundSwitch
        on={options.ignoreBackground}
        onChange={(ignoreBackground) => onOptions({ ignoreBackground })}
        background={study?.background ?? null}
        scope="stats"
      />
    </section>
  )
}
