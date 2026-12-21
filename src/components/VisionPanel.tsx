import { useMemo } from 'react'
import type { Swatch } from '../engine/palette.ts'
import { confusablePairs, simulateHex, type VisionType } from '../engine/vision.ts'
import { VISION_TYPES } from '../lib/visionTypes.ts'
import type { StudyRun } from '../engine/api.ts'
import { Segmented } from './Segmented.tsx'
import { StudyStatus } from './StudyStatus.tsx'

/** How many confusable pairs to list before summing up the rest. */
const MAX_PAIRS = 6

interface Props {
  swatches: Swatch[] | null
  type: VisionType
  onType: (type: VisionType) => void
  onCopy: (hex: string) => void
  /** The image copy the canvas simulation is drawn from. */
  study: StudyRun | null
  loading: boolean
}

/**
 * Color-blind check: the image (on the canvas) and the palette as they look
 * with each common kind of color blindness, and which palette colors blur
 * together. Simulated from the palette alone, so it needs no extra analysis.
 */
export function VisionPanel({ swatches, type, onType, onCopy, study, loading }: Props) {
  const info = VISION_TYPES.find((t) => t.id === type)!
  const seen = useMemo(() => swatches?.map((s) => simulateHex(type, s.hex)) ?? null, [swatches, type])
  const pairs = useMemo(() => (swatches ? confusablePairs(swatches, type) : []), [swatches, type])

  return (
    <section aria-labelledby="vision-heading" className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)] p-inset">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="vision-heading" className="font-semibold">
          Color-blind check
        </h2>
        <StudyStatus loading={loading} study={study} />
      </div>

      <Segmented options={VISION_TYPES.map((t) => ({ value: t.id, label: t.label }))} value={type} onChange={onType} label="Kind of color blindness" />

      <div className="flex flex-col gap-0.5" aria-live="polite">
        <p className="font-medium">{info.name}</p>
        <p className="text-text-dim">
          {info.who} It mixes up {info.mixes}.
        </p>
      </div>

      {swatches && seen && (
        <figure className="flex flex-col gap-1">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1">
            <span className="text-[0.85em] whitespace-nowrap text-text-faint">Normal</span>
            <div role="img" aria-label="The palette with normal color vision" className="flex h-6 gap-px">
              {swatches.map((s, i) => (
                <span key={i} className="glide min-w-[2px]" style={{ backgroundColor: s.hex, flexGrow: s.share, flexBasis: 0 }} />
              ))}
            </div>
            <span className="text-[0.85em] whitespace-nowrap text-text-faint">{info.label}</span>
            <div role="img" aria-label={`The palette as seen with ${info.name.toLowerCase()}`} className="flex h-6 gap-px">
              {swatches.map((s, i) => (
                <span key={i} className="glide min-w-[2px]" style={{ backgroundColor: seen[i], flexGrow: s.share, flexBasis: 0 }} />
              ))}
            </div>
          </div>
        </figure>
      )}

      {swatches && seen && (
        <div className="flex flex-col gap-2 border-t border-line pt-[calc(var(--spacing-inset)*0.75)] -mx-inset px-inset">
          <h3 className="font-medium">{pairs.length ? 'Colors that may blur together' : 'Every color stays distinct'}</h3>
          {pairs.length === 0 ? (
            <p className="text-text-dim">
              No two palette colors become hard to tell apart. Pairs that differ mostly in hue would show up here.
            </p>
          ) : (
            <ul className="flex flex-col gap-[calc(var(--spacing-row)*0.8)]" aria-label="Pairs of colors that may blur together">
              {pairs.slice(0, MAX_PAIRS).map((p) => {
                const a = swatches[p.a]
                const b = swatches[p.b]
                return (
                  <li key={`${p.a}-${p.b}`} className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3">
                    <span className="flex">
                      <ChipButton hex={a.hex} onCopy={onCopy} />
                      <ChipButton hex={b.hex} onCopy={onCopy} />
                    </span>
                    <span className="flex" aria-label={`look like ${seen[p.a]} and ${seen[p.b]}`} role="img">
                      <span className="size-[clamp(22px,3.4vh,28px)]" style={{ backgroundColor: seen[p.a] }} />
                      <span className="size-[clamp(22px,3.4vh,28px)]" style={{ backgroundColor: seen[p.b] }} />
                    </span>
                    <span className="min-w-0 truncate font-mono text-[0.85em] text-text-dim">
                      {a.hex} · {b.hex}
                    </span>
                  </li>
                )
              })}
              {pairs.length > MAX_PAIRS && <li className="text-text-faint">and {pairs.length - MAX_PAIRS} more pairs</li>}
            </ul>
          )}
          {pairs.length > 0 && (
            <p className="text-[0.85em] text-text-faint">
              Left: the two colors. Right: how they look. To keep them apart, make one clearly lighter or darker; value
              differences survive every kind of color blindness.
            </p>
          )}
        </div>
      )}

      <p className="text-[0.85em] text-text-faint">
        Simulates full color blindness (Machado et al., 2009). Milder forms are more common and see somewhere between
        this and normal vision.
      </p>
    </section>
  )
}

function ChipButton({ hex, onCopy }: { hex: string; onCopy: (hex: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onCopy(hex)}
      aria-label={`Copy ${hex}`}
      title={`${hex}, click to copy`}
      className="press press-soft size-[clamp(22px,3.4vh,28px)]"
      style={{ backgroundColor: hex }}
    />
  )
}
