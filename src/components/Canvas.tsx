import { useLayoutEffect, useRef, useState } from 'react'
import type { Swatch } from '../engine/palette.ts'
import type { LoadedImage } from '../app/useStudio.ts'
import { percent } from '../lib/format.ts'

interface Props {
  image: LoadedImage
  swatches: Swatch[] | null
  active: number | null
  onActive: (index: number | null) => void
  onCopy: (hex: string) => void
}

/** Largest box with the image's aspect ratio that fits inside width x height. */
function fit(aspect: number, width: number, height: number) {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 }
  return width / height > aspect
    ? { width: Math.floor(height * aspect), height: Math.floor(height) }
    : { width: Math.floor(width), height: Math.floor(width / aspect) }
}

/**
 * The artwork, always fully visible (contain, never cropped) at any window
 * size, with a pin on each palette color where it typically appears.
 */
export function Canvas({ image, swatches, active, onActive, onCopy }: Props) {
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

  const activeSwatch = active !== null ? swatches?.[active] : undefined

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
            {swatches?.map((s, i) => {
              const isActive = i === active
              return (
                <button
                  key={`${s.hex}-${i}`}
                  type="button"
                  // Mouse shortcut only: the swatch list offers the same actions to keyboards and screen readers.
                  tabIndex={-1}
                  aria-hidden="true"
                  title={`${s.hex}, click to copy`}
                  onMouseEnter={() => onActive(i)}
                  onMouseLeave={() => onActive(null)}
                  onClick={() => onCopy(s.hex)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-focus shadow-[0_1px_4px_rgba(0,0,0,0.5)] transition-[width,height] duration-150 ease-out-quick ${
                    isActive ? 'z-10 size-[26px] border-[3px]' : 'size-[18px] border-2'
                  }`}
                  style={{ left: `${s.position.x * 100}%`, top: `${s.position.y * 100}%`, backgroundColor: s.hex }}
                />
              )
            })}
            {activeSwatch && (
              <div
                role="presentation"
                className="pointer-events-none absolute z-20 flex items-center gap-2 rounded-control border border-line bg-surface px-2.5 py-1.5 whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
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
          </div>
        </div>
      </div>
      <p className="hidden h-9 shrink-0 items-center px-5 text-text-faint roomy:flex">
        Hover a swatch to find it in the image. Click a swatch or pin to copy its HEX.
      </p>
    </div>
  )
}
