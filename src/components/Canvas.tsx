import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Swatch } from '../engine/palette.ts'
import type { LoadedImage } from '../app/useStudio.ts'
import { percent } from '../lib/format.ts'

/** Largest box with the image's aspect ratio that fits inside width x height. */
function fit(aspect: number, width: number, height: number) {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 }
  return width / height > aspect
    ? { width: Math.floor(height * aspect), height: Math.floor(height) }
    : { width: Math.floor(width), height: Math.floor(width / aspect) }
}

/**
 * The artwork, always fully visible (contain, never cropped) at any window
 * size. Overlays (pins, value and temperature maps) are drawn on top of it,
 * in a box that matches the image exactly.
 */
export function Canvas({ image, hint, children }: { image: LoadedImage; hint: string; children?: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const aspect = image.opened.sourceWidth / image.opened.sourceHeight

  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => setBox(fit(aspect, el.clientWidth, el.clientHeight))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [aspect])

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <div className="relative min-h-0 flex-1 p-[clamp(10px,3vh,28px)]">
        <div ref={stage} className="relative h-full w-full">
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ width: box.width, height: box.height }}
          >
            <img
              src={image.url}
              alt={`The image being analyzed: ${image.name}`}
              draggable={false}
              className="h-full w-full select-none"
            />
            {children}
          </div>
        </div>
      </div>
      <p className="hidden h-9 shrink-0 items-center gap-1 truncate px-5 text-text-faint roomy:flex">
        {hint}
        <span className="hidden [@media(hover:hover)]:inline">
          {' '}
          Press <kbd className="font-mono text-text-dim">?</kbd> for shortcuts.
        </span>
      </p>
    </div>
  )
}

interface PinsProps {
  swatches: Swatch[]
  active: number | null
  onActive: (index: number | null) => void
  onCopy: (hex: string) => void
}

/** A pin on each palette color where it typically appears, with a label for the active one. */
export function PalettePins({ swatches, active, onActive, onCopy }: PinsProps) {
  const activeSwatch = active !== null ? swatches[active] : undefined
  return (
    <>
      {swatches.map((s, i) => {
        const isActive = i === active
        return (
          <button
            key={i}
            type="button"
            // Mouse shortcut only: the swatch list offers the same actions to keyboards and screen readers.
            tabIndex={-1}
            aria-hidden="true"
            title={`${s.hex}, click to copy`}
            onMouseEnter={() => onActive(i)}
            onMouseLeave={() => onActive(null)}
            onClick={() => onCopy(s.hex)}
            className={`glide absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-focus shadow-[0_1px_4px_rgba(0,0,0,0.5)] ${
              isActive ? 'z-10 size-[26px] border-[3px]' : 'size-[18px] border-2'
            }`}
            style={{ left: `${s.position.x * 100}%`, top: `${s.position.y * 100}%`, backgroundColor: s.hex }}
          />
        )
      })}
      {activeSwatch && (
        <div
          key={active}
          role="presentation"
          className="pointer-events-none absolute z-20 flex animate-fade items-center gap-2 rounded-control border border-line bg-surface px-2.5 py-1.5 whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
          style={{
            top: `${activeSwatch.position.y * 100}%`,
            ...(activeSwatch.position.x > 0.6
              ? { right: `calc(${(1 - activeSwatch.position.x) * 100}% + 20px)` }
              : { left: `calc(${activeSwatch.position.x * 100}% + 20px)` }),
            transform: 'translateY(-50%)',
          }}
        >
          <span className="size-3" style={{ backgroundColor: activeSwatch.hex }} />
          <span className="font-mono font-medium">{activeSwatch.hex}</span>
          <span className="text-text-dim">{percent(activeSwatch.share)} of image</span>
        </div>
      )}
    </>
  )
}
