import type { Swatch } from '../engine/palette.ts'
import type { HarmonyResult, SuggestedColor } from '../engine/harmony.ts'

interface Props {
  harmony: HarmonyResult
  swatches: Swatch[]
  active: number | null
  onActive: (index: number | null) => void
  /** Suggested colors to show as dashed dots, at the lead color's distance from the center. */
  preview?: { colors: SuggestedColor[]; chroma: number } | null
}

const SIZE = 160
const C = SIZE / 2
const R = 64
/** Chroma at which a dot reaches the rim. Square-root scale, so muted art palettes still spread out. */
const CHROMA_RIM = 0.25

/** Artist-wheel angle (0 = red, at the top, clockwise) and radius to SVG x/y. */
function at(angle: number, radius: number) {
  const t = (angle * Math.PI) / 180
  return { x: C + Math.sin(t) * radius, y: C - Math.cos(t) * radius }
}

function sectorPath(center: number, half: number) {
  const a = at(center - half, R + 6)
  const b = at(center + half, R + 6)
  const large = half * 2 > 180 ? 1 : 0
  return `M ${C} ${C} L ${a.x} ${a.y} A ${R + 6} ${R + 6} 0 ${large} 1 ${b.x} ${b.y} Z`
}

/**
 * The palette on the artist's wheel. Drawn in neutral grays only: the dots
 * carry the image's colors, so the wheel never shows a rainbow of its own.
 * Angle is hue, distance from the center is chroma, dot size is share.
 * Neutrals cluster in the middle.
 */
export function HarmonyWheel({ harmony, swatches, active, onActive, preview }: Props) {
  const neutrals = harmony.points.filter((p) => p.angle === null)
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-auto w-full" role="img" aria-label={`Color wheel. ${harmony.title}. ${harmony.reason}`}>
      {/* Scheme sectors behind everything. */}
      {harmony.sectors.map(([center, half], i) => (
        <path key={i} d={sectorPath(center, half)} fill="var(--color-surface-2)" />
      ))}
      <circle cx={C} cy={C} r={R} fill="none" stroke="var(--color-line)" />
      <circle cx={C} cy={C} r={R / 2} fill="none" stroke="var(--color-line)" strokeDasharray="2 3" />
      {/* Ticks every 30°, the 12 steps of the artist's wheel. */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = at(i * 30, R)
        const b = at(i * 30, R + (i % 4 === 0 ? 7 : 4))
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-text-faint)" />
      })}
      {(
        [
          [0, 'R'],
          [120, 'Y'],
          [240, 'B'],
        ] as const
      ).map(([angle, label]) => {
        const p = at(angle, R + 13)
        return (
          <text key={label} x={p.x} y={p.y} fill="var(--color-text-faint)" fontSize="9" textAnchor="middle" dominantBaseline="central">
            {label}
          </text>
        )
      })}
      {harmony.points.map((p) => {
        const swatch = swatches[p.index]
        if (!swatch) return null
        const isActive = active === p.index
        const radius = 3 + Math.sqrt(p.share) * 12
        let pos: { x: number; y: number }
        if (p.angle === null) {
          // Neutrals: a small ring around the center, so they don't hide each other.
          const k = neutrals.indexOf(p)
          pos = neutrals.length === 1 ? { x: C, y: C } : at((360 / neutrals.length) * k, 7)
        } else {
          pos = at(p.angle, Math.sqrt(Math.min(1, p.chroma / CHROMA_RIM)) * R)
        }
        return (
          <circle
            key={p.index}
            cx={pos.x}
            cy={pos.y}
            r={isActive ? radius + 2 : radius}
            fill={swatch.hex}
            className="glide"
            stroke={isActive ? 'var(--color-focus)' : 'var(--color-bg)'}
            strokeWidth={isActive ? 2 : 1}
            onMouseEnter={() => onActive(p.index)}
            onMouseLeave={() => onActive(null)}
          >
            <title>{swatch.hex}</title>
          </circle>
        )
      })}
      {preview?.colors.map((c) => {
        const pos = at(c.angle, Math.sqrt(Math.min(1, preview.chroma / CHROMA_RIM)) * R)
        return (
          <circle
            key={`${c.angle}-${c.hex}`}
            cx={pos.x}
            cy={pos.y}
            r={7}
            fill={c.hex}
            stroke="var(--color-focus)"
            strokeWidth={1.5}
            strokeDasharray="2.5 2"
            className="animate-pop"
            style={{ transformOrigin: `${pos.x}px ${pos.y}px`, transformBox: 'view-box' }}
          />
        )
      })}
    </svg>
  )
}
