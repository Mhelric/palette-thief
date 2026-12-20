import type { KeyboardEvent } from 'react'
import type { PaletteRun } from '../engine/api.ts'
import { MAX_UI_COLORS, MIN_UI_COLORS, type StudioOptions } from '../app/useStudio.ts'
import { lchLabel, percent } from '../lib/format.ts'
import { CheckIcon, CopyIcon } from './icons.tsx'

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

export function Inspector({ result, options, analyzing, active, copied, analysisSize, onOptions, onActive, onCopy }: Props) {
  const swatches = result?.swatches ?? null
  const fill = ((options.colors - MIN_UI_COLORS) / (MAX_UI_COLORS - MIN_UI_COLORS)) * 100

  return (
    <div className="flex flex-col">
      <section aria-labelledby="palette-heading" className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)] p-inset">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="palette-heading" className="font-semibold">
            Palette
          </h2>
          <span className="font-mono text-[0.92em] text-text-dim" aria-live="polite">
            {analyzing && swatches ? 'updating…' : swatches ? `${swatches.length} colors` : ''}
          </span>
        </div>

        {/* Proportion bar: each color's width is its share of the image. */}
        <div
          role="img"
          aria-label={swatches ? `Color proportions: ${swatches.map((s) => `${s.hex} ${percent(s.share)}`).join(', ')}` : 'Reading colors'}
          className={`flex h-7 gap-px ${swatches ? '' : 'bg-surface-2'}`}
        >
          {swatches?.map((s, i) => (
            <span
              key={`${s.hex}-${i}`}
              className={`min-w-[2px] transition-opacity ${active !== null && active !== i ? 'opacity-40' : ''}`}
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

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3">
            <span aria-hidden="true">Ignore background</span>
            <button
              type="button"
              role="switch"
              aria-checked={options.ignoreBackground}
              aria-label="Ignore background"
              onClick={() => onOptions({ ignoreBackground: !options.ignoreBackground })}
              className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${options.ignoreBackground ? 'bg-focus' : 'bg-surface-2 ring-1 ring-line ring-inset'}`}
            >
              <span
                className={`absolute top-0.5 size-3 rounded-full transition-[left] duration-150 ease-out-quick ${
                  options.ignoreBackground ? 'left-[14px] bg-on-focus' : 'left-0.5 bg-text-dim'
                }`}
              />
            </button>
          </div>
          <p className="text-[0.92em] text-text-faint">
            {!result
              ? ' '
              : result.background.detected
                ? `Skipped a flat backdrop (${percent(result.background.share)} of the image).`
                : options.ignoreBackground
                  ? 'No flat backdrop found, so every pixel counts.'
                  : 'The backdrop is included in the palette.'}
          </p>
        </div>

        <ul aria-label="Colors, largest first" onKeyDown={moveFocus} className="-mx-2 flex flex-col">
          {swatches
            ? swatches.map((s, i) => {
                const isCopied = copied === s.hex
                return (
                  <li key={`${s.hex}-${i}`}>
                    <button
                      type="button"
                      data-row
                      onClick={() => onCopy(s.hex)}
                      onMouseEnter={() => onActive(i)}
                      onMouseLeave={() => onActive(null)}
                      onFocus={() => onActive(i)}
                      onBlur={() => onActive(null)}
                      aria-label={`${s.hex}, ${percent(s.share)} of the image. Click to copy.`}
                      className={`group grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-control px-2 py-[clamp(3px,0.7vh,6px)] text-left transition-colors ${
                        active === i ? 'bg-surface-2' : 'hover:bg-surface-2'
                      }`}
                    >
                      <span className="size-[clamp(24px,4vh,32px)] shrink-0" style={{ backgroundColor: s.hex }} />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-mono font-medium">{s.hex}</span>
                        <span className="truncate font-mono text-[0.85em] text-text-faint">{lchLabel(s.oklch)}</span>
                      </span>
                      <span className="font-mono text-[0.92em] text-text-dim">{isCopied ? 'Copied' : percent(s.share)}</span>
                      <span className={isCopied ? 'text-text' : 'text-text-faint group-hover:text-text-dim'}>
                        {isCopied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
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
