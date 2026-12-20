import type { KeyboardEvent } from 'react'
import type { StudioOptions } from '../app/useStudio.ts'
import type { StudyRun } from '../engine/api.ts'
import { NEUTRAL_CHROMA, REGION, type TemperatureShare } from '../engine/study.ts'
import { percent } from '../lib/format.ts'
import { temperatureVerdict } from '../lib/verdicts.ts'
import { BackgroundSwitch } from './BackgroundSwitch.tsx'
import { StudyStatus } from './StudyStatus.tsx'

export type TemperatureFocus = 1 | 2 | 3

const CLASSES: { id: TemperatureFocus; key: 'warm' | 'cool' | 'neutral'; name: string; covers: string }[] = [
  { id: REGION.WARM, key: 'warm', name: 'Warm', covers: 'pinks, reds, oranges, yellows' },
  { id: REGION.COOL, key: 'cool', name: 'Cool', covers: 'greens, cyans, blues, violets' },
  { id: REGION.NEUTRAL, key: 'neutral', name: 'Neutral', covers: 'grays and near-grays' },
]

interface Props {
  study: StudyRun | null
  loading: boolean
  error: string | null
  focus: TemperatureFocus
  options: StudioOptions
  onFocus: (focus: TemperatureFocus) => void
  onOptions: (patch: Partial<StudioOptions>) => void
}

export function TemperaturePanel({ study, loading, error, focus, options, onFocus, onOptions }: Props) {
  const t = study?.temperature
  const verdict = t ? temperatureVerdict(t) : null

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const at = CLASSES.findIndex((c) => c.id === focus)
    const next = (at + step + CLASSES.length) % CLASSES.length
    onFocus(CLASSES[next].id)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]')[next]?.focus()
  }

  return (
    <section aria-labelledby="temperature-heading" className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)] p-inset">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="temperature-heading" className="font-semibold">
          Temperature
        </h2>
        <StudyStatus loading={loading} study={study} />
      </div>

      {error && <p className="text-danger">{error}</p>}

      {/* Ratio bar: each part is filled with the average color of those pixels. */}
      <div
        role="img"
        aria-label={verdict ? verdict.detail : 'Temperature balance, loading'}
        className={`flex h-7 gap-px ${t ? '' : 'bg-surface-2'}`}
      >
        {t &&
          CLASSES.map((c) => {
            const part: TemperatureShare = t[c.key]
            return part.share > 0 ? (
              <span
                key={c.key}
                className={`min-w-[2px] transition-opacity ${focus === c.id ? '' : 'opacity-40'}`}
                style={{ backgroundColor: part.hex ?? undefined, flexGrow: part.share, flexBasis: 0 }}
              />
            ) : null
          })}
      </div>

      {verdict && (
        <div className="flex flex-col gap-0.5" aria-live="polite">
          <p className="font-medium">{verdict.title}</p>
          <p className="text-text-dim">{verdict.detail}</p>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <span className="text-text-dim" id="temperature-show">
          Show in color
        </span>
        <div role="radiogroup" aria-labelledby="temperature-show" onKeyDown={onKey} className="-mx-2 flex flex-col">
          {CLASSES.map((c) => {
            const part = t?.[c.key]
            const checked = focus === c.id
            return (
              <button
                key={c.key}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => onFocus(c.id)}
                className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2 py-[clamp(3px,0.7vh,6px)] text-left transition-colors ${
                  checked ? 'bg-surface-2' : 'hover:bg-surface-2'
                }`}
              >
                <span
                  className={`size-[clamp(24px,4vh,32px)] ${part?.hex ? '' : 'bg-surface-2'}`}
                  style={{ backgroundColor: part?.hex ?? undefined }}
                />
                <span className="flex min-w-0 flex-col">
                  <span className={checked ? 'font-medium' : ''}>
                    {c.name}
                    {part?.hex && <span className="ml-2 font-mono text-[0.85em] text-text-faint">avg {part.hex}</span>}
                  </span>
                  <span className="truncate text-[0.85em] text-text-faint">{c.covers}</span>
                </span>
                <span className="font-mono text-[0.92em] text-text-dim">{part ? percent(part.share) : ''}</span>
              </button>
            )
          })}
        </div>
      </div>

      <BackgroundSwitch
        on={options.ignoreBackground}
        onChange={(ignoreBackground) => onOptions({ ignoreBackground })}
        background={study?.background ?? null}
        scope="stats"
      />

      <p className="text-[0.85em] text-text-faint">
        A rule of thumb, applied per pixel: colors with chroma under {NEUTRAL_CHROMA} count as neutral. Edge cases like
        yellow-green or magenta are a judgment call.
      </p>
    </section>
  )
}
