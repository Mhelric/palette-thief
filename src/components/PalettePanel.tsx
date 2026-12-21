import { useMemo, useState, type KeyboardEvent } from 'react'
import type { PaletteRun } from '../engine/api.ts'
import { MAX_UI_COLORS, MIN_UI_COLORS, type StudioOptions } from '../app/useStudio.ts'
import { lchLabel, percent } from '../lib/format.ts'
import { analyzeHarmony, suggestHarmonies, type Suggestion } from '../engine/harmony.ts'
import { BackgroundSwitch } from './BackgroundSwitch.tsx'
import { HarmonyWheel } from './HarmonyWheel.tsx'
import { BookmarkIcon, CheckIcon, CopyIcon } from './icons.tsx'

interface Props {
  result: PaletteRun | null
  options: StudioOptions
  analyzing: boolean
  active: number | null
  copied: string | null
  analysisSize: { width: number; height: number }
  onOptions: (patch: Partial<StudioOptions>) => void
  onActive: (index: number | null) => void
  onCopy: (hex: string) => void
  /** True when this exact palette is already in the library. */
  saved: boolean
  onSave: () => void
}

/** Arrow keys move between swatch rows, like a list in any editor. */
function moveFocus(e: KeyboardEvent<HTMLUListElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
  const rows = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-row]'))
  const at = rows.indexOf(document.activeElement as HTMLButtonElement)
  const next =
    e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))
  rows[next]?.focus()
  e.preventDefault()
}

export function PalettePanel({ result, options, analyzing, active, copied, analysisSize, onOptions, onActive, onCopy, saved, onSave }: Props) {
  const swatches = result?.swatches ?? null
  const harmony = useMemo(() => (swatches ? analyzeHarmony(swatches) : null), [swatches])
  const ideas = useMemo(() => (swatches ? suggestHarmonies(swatches) : null), [swatches])
  const [previewing, setPreviewing] = useState<Suggestion | null>(null)
  const fill = ((options.colors - MIN_UI_COLORS) / (MAX_UI_COLORS - MIN_UI_COLORS)) * 100

  return (
    <div className="flex flex-col">
      <section aria-labelledby="palette-heading" className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)] p-inset">
        <div className="flex items-baseline gap-3">
          <h2 id="palette-heading" className="font-semibold">
            Palette
          </h2>
          <span className="flex-1" />
          <span className="font-mono text-[0.92em] text-text-dim" aria-live="polite">
            {analyzing && swatches ? 'updating…' : swatches ? `${swatches.length} colors` : ''}
          </span>
          <button
            type="button"
            onClick={onSave}
            disabled={!swatches}
            aria-label={saved ? 'Saved in your library. Save again to rename it.' : 'Save this palette to your library'}
            title={saved ? 'Saved in your library' : 'Save to your library (S)'}
            className="press -my-1 flex items-center gap-1.5 self-center rounded-control border border-line px-2 py-0.5 text-text-dim hover:bg-surface-2 hover:text-text disabled:opacity-40"
          >
            <BookmarkIcon size={13} filled={saved} className={saved ? 'animate-pop text-text' : ''} />
            {saved ? 'Saved' : 'Save'}
          </button>
        </div>

        {/* Proportion bar: each color's width is its share of the image. */}
        <div
          role="img"
          aria-label={swatches ? `Color proportions: ${swatches.map((s) => `${s.hex} ${percent(s.share)}`).join(', ')}` : 'Reading colors'}
          className={`flex h-7 gap-px ${swatches ? '' : 'bg-surface-2'}`}
        >
          {swatches?.map((s, i) => (
            <span
              key={i}
              className={`glide min-w-[2px] ${active !== null && active !== i ? 'opacity-40' : ''}`}
              style={{ backgroundColor: s.hex, flexGrow: s.share, flexBasis: 0 }}
            />
          ))}
        </div>

        <label className="flex items-center gap-3">
          <span className="text-text-dim">Colors</span>
          <input
            type="range"
            className="range min-w-0 flex-1"
            min={MIN_UI_COLORS}
            max={MAX_UI_COLORS}
            step={1}
            value={options.colors}
            style={{ '--fill': `${fill}%` } as React.CSSProperties}
            onChange={(e) => onOptions({ colors: Number(e.target.value) })}
            aria-valuetext={`${options.colors} colors`}
          />
          <span className="w-[2ch] text-right font-mono font-medium">{options.colors}</span>
        </label>

        <BackgroundSwitch
          on={options.ignoreBackground}
          onChange={(ignoreBackground) => onOptions({ ignoreBackground })}
          background={result?.background ?? null}
          scope="palette"
        />

        <ul aria-label="Colors, largest first" onKeyDown={moveFocus} className="stagger -mx-2 flex flex-col">
          {swatches
            ? swatches.map((s, i) => {
                const isCopied = copied === s.hex
                return (
                  <li key={i} style={{ '--i': i } as React.CSSProperties}>
                    <button
                      type="button"
                      data-row
                      onClick={() => onCopy(s.hex)}
                      onMouseEnter={() => onActive(i)}
                      onMouseLeave={() => onActive(null)}
                      onFocus={() => onActive(i)}
                      onBlur={() => onActive(null)}
                      className={`press press-soft group grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-control px-2 py-[clamp(3px,0.7vh,6px)] text-left ${
                        active === i ? 'bg-surface-2' : 'hover:bg-surface-2'
                      }`}
                    >
                      <span className="glide size-[clamp(24px,4vh,32px)] shrink-0" style={{ backgroundColor: s.hex }} />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-mono font-medium">{s.hex}</span>
                        <span className="truncate font-mono text-[0.85em] text-text-faint">{lchLabel(s.oklch)}</span>
                      </span>
                      <span className="font-mono text-[0.92em] text-text-dim">
                        {isCopied ? 'Copied' : percent(s.share)}
                        {/* The visible text is the button's name; this finishes the sentence for screen readers. */}
                        <span className="sr-only">{isCopied ? '.' : ' of the image. Click to copy.'}</span>
                      </span>
                      <span className={isCopied ? 'text-text' : 'text-text-faint group-hover:text-text-dim'}>
                        {isCopied ? <CheckIcon size={14} className="animate-pop" /> : <CopyIcon size={14} />}
                      </span>
                    </button>
                  </li>
                )
              })
            : Array.from({ length: options.colors }, (_, i) => (
                <li key={i} className="flex items-center gap-3 px-2 py-[clamp(3px,0.7vh,6px)]" aria-hidden="true">
                  <span className="size-[clamp(24px,4vh,32px)] bg-surface-2" />
                  <span className="h-3 w-24 rounded-sm bg-surface-2" />
                </li>
              ))}
        </ul>

        {harmony && swatches && (
          <section aria-labelledby="harmony-heading" className="-mx-inset flex flex-col gap-2 border-t border-line px-inset pt-inset">
            <h2 id="harmony-heading" className="font-semibold">
              Harmony
            </h2>
            <div className="grid grid-cols-[clamp(104px,34%,150px)_minmax(0,1fr)] items-start gap-x-3">
              <HarmonyWheel
                harmony={harmony}
                swatches={swatches}
                active={active}
                onActive={onActive}
                preview={previewing && ideas ? { colors: previewing.colors, chroma: swatches[ideas.base].oklch.c } : null}
              />
              <div className="flex flex-col gap-1" aria-live="polite">
                <p className="font-medium">{harmony.title}</p>
                <p className="text-text-dim">{harmony.reason}</p>
              </div>
            </div>
            {ideas && (
              <div className="flex flex-col gap-1.5 pt-1">
                <h3 className="font-medium">
                  Try adding
                  <span className="font-normal text-text-dim"> · built on </span>
                  <span className="inline-flex items-center gap-1.5 align-baseline font-mono font-normal text-text-dim">
                    <span className="inline-block size-2.5" style={{ backgroundColor: swatches[ideas.base].hex }} />
                    {swatches[ideas.base].hex}
                  </span>
                </h3>
                <ul className="flex flex-col" aria-label="Colors that would complete each scheme">
                  {ideas.suggestions.map((s) => (
                    <li
                      key={s.id}
                      onMouseEnter={() => setPreviewing(s)}
                      onMouseLeave={() => setPreviewing(null)}
                      onFocus={() => setPreviewing(s)}
                      onBlur={() => setPreviewing(null)}
                      title={s.note}
                      className={`-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2 py-[clamp(2px,0.5vh,4px)] ${
                        previewing?.id === s.id ? 'bg-surface-2' : ''
                      }`}
                    >
                      <span>{s.title}</span>
                      <span className="flex gap-1.5">
                        {s.colors.map((c) => (
                          <button
                            key={c.hex + c.angle}
                            type="button"
                            onClick={() => onCopy(c.hex)}
                            aria-label={`${s.title}: copy ${c.hex}`}
                            title={`${c.hex}, click to copy`}
                            className="press press-soft size-[clamp(20px,3vh,24px)] rounded-[4px] ring-1 ring-line"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-[0.85em] text-text-faint">
              Read on the painter's red-yellow-blue wheel. Farther from the center means more saturated; bigger dots cover more of the image.{ideas ? ' Suggestions keep the lead color’s lightness and chroma; hover one to see it on the wheel.' : ''}
            </p>
          </section>
        )}

        {result && (
          <p className="text-[0.85em] text-text-faint">
            Read from a {analysisSize.width}×{analysisSize.height} copy in {Math.max(1, Math.round(result.paletteMs))} ms, on
            this device.
          </p>
        )}
      </section>
    </div>
  )
}
