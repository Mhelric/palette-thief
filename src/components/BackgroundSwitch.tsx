import type { BackgroundInfo } from '../engine/palette.ts'
import { percent } from '../lib/format.ts'

interface Props {
  on: boolean
  onChange: (on: boolean) => void
  /** What the last analysis found, or null while it runs. */
  background: BackgroundInfo | null
  /** What the backdrop is left out of: "palette", "stats". */
  scope: string
}

/** "Ignore background" switch, shared by every Studio tab so the setting is the same everywhere. */
export function BackgroundSwitch({ on, onChange, background, scope }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden="true">Ignore background</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Ignore background"
          onClick={() => onChange(!on)}
          className={`group relative h-4 w-7 shrink-0 rounded-full transition-colors duration-200 ${on ? 'bg-focus' : 'bg-surface-2 ring-1 ring-line ring-inset'}`}
        >
          {/* The thumb glides on a spring and stretches toward its next side while pressed. */}
          <span
            className={`switch-thumb absolute top-0.5 left-0.5 h-3 w-3 rounded-full group-active:w-[15px] ${
              on ? 'translate-x-[12px] bg-on-focus group-active:translate-x-[9px]' : 'bg-text-dim'
            }`}
          />
        </button>
      </div>
      <p className="text-[0.92em] text-text-faint">
        {!background
          ? ' '
          : background.detected
            ? `Skipped a flat backdrop (${percent(background.share)} of the image).`
            : on
              ? 'No flat backdrop found, so every pixel counts.'
              : `The backdrop is included in the ${scope}.`}
      </p>
    </div>
  )
}
