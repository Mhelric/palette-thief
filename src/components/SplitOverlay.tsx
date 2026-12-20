import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'

interface Props {
  /** RGBA pixels of the overlay, width x height. */
  rgba: Uint8ClampedArray
  width: number
  height: number
  /** Where the divider sits, 0–100 (% from the left). Left of it is the original image. */
  split: number
  onSplit: (split: number) => void
  /** What the overlay shows, for screen readers ("value view", "temperature map"). */
  label: string
}

/**
 * Before/after comparison: the original on the left of the divider, the
 * overlay on the right. Drag anywhere on the image, or use the arrow keys on
 * the handle, to move the divider.
 */
export function SplitOverlay({ rgba, width, height, split, onSplit, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dragging = useRef(false)

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || rgba.length !== width * height * 4) return
    ctx.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0)
  }, [rgba, width, height])

  const moveTo = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    onSplit(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)))
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 2
    const next =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown'
        ? split - step
        : e.key === 'ArrowRight' || e.key === 'ArrowUp'
          ? split + step
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? 100
              : null
    if (next === null) return
    e.preventDefault()
    onSplit(Math.min(100, Math.max(0, next)))
  }

  return (
    <div
      className="group/split absolute inset-0 animate-fade cursor-ew-resize touch-none select-none"
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        moveTo(e)
      }}
      onPointerMove={(e) => dragging.current && moveTo(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <canvas
        ref={canvas}
        width={width}
        height={height}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }}
      />
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Compare the original with the ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        aria-valuetext={`${Math.round(100 - split)}% ${label}`}
        onKeyDown={onKey}
        className="group absolute inset-y-0 w-0 outline-none"
        style={{ left: `${split}%` }}
      >
        <span className="absolute inset-y-0 -left-px w-0.5 bg-focus shadow-[0_0_4px_rgba(0,0,0,0.6)]" />
        <span className="absolute top-1/2 left-0 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-focus transition-[scale] duration-[470ms] ease-spring-quick group-active/split:scale-115 text-on-focus shadow-[0_1px_6px_rgba(0,0,0,0.5)] group-focus-visible:ring-2 group-focus-visible:ring-focus group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-bg">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 7-5 5 5 5" />
            <path d="m15 7 5 5-5 5" />
          </svg>
        </span>
      </div>
      <span className="pointer-events-none absolute top-2 left-2 max-w-[calc(50%-12px)] truncate rounded-control bg-bg/80 px-2 py-0.5 text-[0.85em] text-text-dim" style={{ opacity: split > 12 ? 1 : 0 }}>
        Original
      </span>
      <span className="pointer-events-none absolute top-2 right-2 max-w-[calc(50%-12px)] truncate rounded-control bg-bg/80 px-2 py-0.5 text-[0.85em] text-text-dim" style={{ opacity: split < 88 ? 1 : 0 }}>
        {label.charAt(0).toUpperCase() + label.slice(1)}
      </span>
    </div>
  )
}
