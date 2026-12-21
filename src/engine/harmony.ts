/**
 * Harmony read: which classic color scheme a palette follows, if any. Pure.
 *
 * Hues are placed on the ARTIST'S (red-yellow-blue) wheel, not on OKLCH's own
 * hue circle. Painters learn harmony on the RYB wheel, where red sits
 * opposite green and yellow opposite violet; on perceptual wheels red's
 * opposite is cyan, which would make familiar schemes read as "no scheme".
 * OKLCH hue is mapped to the RYB wheel piecewise-linearly between landmarks
 * measured from pure sRGB colors (see ARTIST_LANDMARKS).
 *
 * Schemes are found by template fitting: each scheme is a set of hue sectors
 * (one wide sector for analogous; two opposite ones for complementary...).
 * Every rotation of every template is tried, and the simplest scheme whose
 * sectors hold most of the colored area wins. Neutrals sit outside the wheel.
 */

import { oklchToHex, type Oklch } from './color.ts'

/** Colors below this chroma have no reliable hue and count as neutral. */
export const CHROMATIC_MIN = 0.04
/** A scheme must hold at least this share of the colored area. */
export const MIN_COVERAGE = 0.85
/** Every sector of a multi-sector scheme must hold at least this much. */
const MIN_SECTOR = 0.08
/** Colored area outside the scheme above this is called out as an accent. */
const ACCENT_MIN = 0.05

/** [OKLCH hue, artist-wheel angle] pairs, in order. Red is 0°, yellow 120°, blue 240°. */
export const ARTIST_LANDMARKS: [number, number][] = [
  [29.2, 0], // red #FF0000
  [58, 60], // orange #FF8C00
  [109.8, 120], // yellow #FFFF00
  [142.5, 180], // green #00FF00
  [194.8, 210], // blue-green #00A0A0
  [264.1, 240], // blue #0000FF
  [298.8, 270], // blue-violet #8F00FF
  [328.4, 300], // violet #800080
  [389.2, 360], // red again, one turn on
]

export type SchemeId = 'none' | 'neutral' | 'monochromatic' | 'analogous' | 'complementary' | 'split-complementary' | 'triadic'

interface Template {
  id: Exclude<SchemeId, 'none' | 'neutral'>
  name: string
  /** Sector centers, in degrees from the rotation. */
  offsets: number[]
  /** Half-width of each sector, in degrees. */
  halfWidth: number
}

/** Simplest first: when several fit, the first one wins. */
export const TEMPLATES: Template[] = [
  { id: 'monochromatic', name: 'Monochromatic', offsets: [0], halfWidth: 10 },
  { id: 'analogous', name: 'Analogous', offsets: [0], halfWidth: 40 },
  { id: 'complementary', name: 'Complementary', offsets: [0, 180], halfWidth: 25 },
  { id: 'split-complementary', name: 'Split-complementary', offsets: [0, 150, 210], halfWidth: 18 },
  { id: 'triadic', name: 'Triadic', offsets: [0, 120, 240], halfWidth: 25 },
]

export interface HarmonyInput {
  oklch: Oklch
  share: number
}

export interface WheelPoint {
  /** Index into the input list. */
  index: number
  /** Artist-wheel angle in degrees, or null for neutrals. */
  angle: number | null
  chroma: number
  share: number
}

export interface HarmonyResult {
  scheme: SchemeId
  title: string
  reason: string
  points: WheelPoint[]
  /** Sectors of the matched scheme, as [center, halfWidth] in artist-wheel degrees. */
  sectors: [number, number][]
  /** Share of the colored area inside the scheme's sectors (1 for neutral palettes). */
  coverage: number
  /** Share of the whole palette that is neutral. */
  neutralShare: number
}

const mod360 = (a: number) => ((a % 360) + 360) % 360
/** Smallest angle between two hues, 0–180. */
export const hueDistance = (a: number, b: number) => {
  const d = Math.abs(mod360(a) - mod360(b))
  return d > 180 ? 360 - d : d
}

/** OKLCH hue (degrees) to artist-wheel angle (degrees). */
export function toArtistHue(oklchHue: number): number {
  let h = mod360(oklchHue)
  if (h < ARTIST_LANDMARKS[0][0]) h += 360
  for (let i = 1; i < ARTIST_LANDMARKS.length; i++) {
    const [h0, a0] = ARTIST_LANDMARKS[i - 1]
    const [h1, a1] = ARTIST_LANDMARKS[i]
    if (h <= h1) return mod360(a0 + ((h - h0) / (h1 - h0)) * (a1 - a0))
  }
  return 0
}

/** Artist-wheel angle (degrees) back to OKLCH hue (degrees): the inverse of toArtistHue. */
export function fromArtistHue(angle: number): number {
  const a = mod360(angle)
  for (let i = 1; i < ARTIST_LANDMARKS.length; i++) {
    const [h0, a0] = ARTIST_LANDMARKS[i - 1]
    const [h1, a1] = ARTIST_LANDMARKS[i]
    if (a <= a1) return mod360(h0 + ((a - a0) / (a1 - a0)) * (h1 - h0))
  }
  return mod360(ARTIST_LANDMARKS[0][0])
}

const HUE_NAMES = [
  'reds',
  'red-oranges',
  'oranges',
  'golds',
  'yellows',
  'yellow-greens',
  'greens',
  'teals',
  'blues',
  'blue-violets',
  'violets',
  'magentas',
]

/** Plain name for an artist-wheel angle, by the nearest of the 12 classic steps. */
export function artistHueName(angle: number): string {
  return HUE_NAMES[Math.round(mod360(angle) / 30) % 12]
}

/** Weighted circular mean of angles, in degrees. */
function circularMean(items: { angle: number; weight: number }[]): number {
  let x = 0
  let y = 0
  for (const { angle, weight } of items) {
    x += Math.cos((angle * Math.PI) / 180) * weight
    y += Math.sin((angle * Math.PI) / 180) * weight
  }
  return mod360((Math.atan2(y, x) * 180) / Math.PI)
}

interface Fit {
  template: Template
  rotation: number
  coverage: number
  /** Colored weight in each sector, as a share of all colored weight. */
  sectorShares: number[]
}

function bestFit(template: Template, hues: { angle: number; weight: number }[]): Fit | null {
  let best: Fit | null = null
  let bestSpread = Infinity
  for (let rotation = 0; rotation < 360; rotation++) {
    const sectorShares = template.offsets.map(() => 0)
    let spread = 0
    for (const { angle, weight } of hues) {
      for (let s = 0; s < template.offsets.length; s++) {
        const d = hueDistance(angle, rotation + template.offsets[s])
        if (d <= template.halfWidth) {
          sectorShares[s] += weight
          spread += d * weight
          break
        }
      }
    }
    if (template.offsets.length > 1 && sectorShares.some((w) => w < MIN_SECTOR)) continue
    const coverage = sectorShares.reduce((a, b) => a + b, 0)
    // Most coverage wins; on a tie, the rotation that centers the hues best.
    if (!best || coverage > best.coverage + 1e-9 || (Math.abs(coverage - best.coverage) <= 1e-9 && spread < bestSpread)) {
      best = { template, rotation, coverage, sectorShares }
      bestSpread = spread
    }
  }
  return best
}

const pct = (n: number) => `${Math.round(n * 100)}%`

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function analyzeHarmony(colors: HarmonyInput[]): HarmonyResult {
  const total = colors.reduce((a, c) => a + c.share, 0) || 1
  const points: WheelPoint[] = colors.map((c, index) => ({
    index,
    angle: c.oklch.c >= CHROMATIC_MIN ? toArtistHue(c.oklch.h) : null,
    chroma: c.oklch.c,
    share: c.share / total,
  }))
  const chromatic = points.filter((p) => p.angle !== null)
  const colored = chromatic.reduce((a, p) => a + p.share, 0)
  const neutralShare = 1 - colored
  const neutralNote =
    neutralShare >= 0.05 ? ` Neutrals (${pct(neutralShare)} of the palette) have no hue, so they sit in the middle and don't count.` : ''

  if (chromatic.length === 0 || colored < 0.03) {
    return {
      scheme: 'neutral',
      title: 'Neutral',
      reason: 'Almost every color is a gray or near-gray, so there is no hue scheme to read. Value and temperature carry this piece.',
      points,
      sectors: [],
      coverage: 1,
      neutralShare,
    }
  }

  const hues = chromatic.map((p) => ({ angle: p.angle!, weight: p.share / colored }))

  for (const template of TEMPLATES) {
    const fit = bestFit(template, hues)
    if (!fit || fit.coverage < MIN_COVERAGE) continue
    const sectors = template.offsets.map((o): [number, number] => [mod360(fit.rotation + o), template.halfWidth])
    // Name each sector by the average hue that actually fell in it.
    const named = sectors.map(([center, half], i) => {
      const inside = hues.filter((h) => hueDistance(h.angle, center) <= half)
      return { name: artistHueName(inside.length ? circularMean(inside) : center), share: fit.sectorShares[i] }
    })
    // Lead with the biggest group; split-complementary keeps its base first, the pair after.
    const order = template.id === 'split-complementary' ? [named[0], ...named.slice(1).sort((a, b) => b.share - a.share)] : [...named].sort((a, b) => b.share - a.share)
    const groups = order.map((g) => g.name)
    const outside = hues.filter((h) => sectors.every(([c, half]) => hueDistance(h.angle, c) > half))
    const outsideShare = outside.reduce((a, h) => a + h.weight, 0)
    const accent = outsideShare >= ACCENT_MIN ? ` Plus an accent of ${artistHueName(circularMean(outside))} (${pct(outsideShare)}).` : ''
    const covers = `${pct(fit.coverage)} of the colored area`
    const lead: Record<Template['id'], string> = {
      monochromatic: `One hue family, ${groups[0]}, holds ${covers}, varied by value and chroma.`,
      analogous: `Neighboring hues, centered on ${groups[0]}, hold ${covers}.`,
      complementary: `${capitalize(groups[0])} are set against their opposites, ${groups[1]}. Together they hold ${covers}.`,
      'split-complementary': `${capitalize(groups[0])} are set against the two hues beside their opposite, ${groups[1]} and ${groups[2]}. Together they hold ${covers}.`,
      triadic: `Three evenly spaced hues, ${joinNames(groups)}, hold ${covers}.`,
    }
    return {
      scheme: template.id,
      title: template.name,
      reason: `${lead[template.id]}${accent}${neutralNote}`,
      points,
      sectors,
      coverage: fit.coverage,
      neutralShare,
    }
  }

  // No template fits: name the main hue families so the read is still useful.
  const families = [...new Set([...hues].sort((a, b) => b.weight - a.weight).map((h) => artistHueName(h.angle)))].slice(0, 3)
  return {
    scheme: 'none',
    title: 'No clear scheme',
    reason: `The hues (mostly ${joinNames(families)}) don't line up with a classic scheme. That can be a deliberate choice, not a flaw.${neutralNote}`,
    points,
    sectors: [],
    coverage: 0,
    neutralShare,
  }
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export interface SuggestedColor {
  hex: string
  /** Artist-wheel angle in degrees. */
  angle: number
}

export interface Suggestion {
  id: Exclude<SchemeId, 'none' | 'neutral' | 'monochromatic'>
  title: string
  /** What to add, in plain words. */
  note: string
  colors: SuggestedColor[]
}

export interface Suggestions {
  /** Index of the lead color the suggestions are built around. */
  base: number
  baseAngle: number
  suggestions: Suggestion[]
}

const SUGGESTED: { id: Suggestion['id']; title: string; offsets: number[]; note: string }[] = [
  { id: 'complementary', title: 'Complementary', offsets: [180], note: 'its opposite, for the strongest contrast' },
  { id: 'split-complementary', title: 'Split-complementary', offsets: [150, 210], note: 'the two hues beside its opposite, softer than a straight complement' },
  { id: 'analogous', title: 'Analogous', offsets: [-30, 30], note: 'its neighbors, for a calm, unified look' },
  { id: 'triadic', title: 'Triadic', offsets: [120, 240], note: 'two hues a third of the wheel away, for a lively balance' },
]

/**
 * Colors that would complete each classic scheme around the palette's lead
 * hue (its biggest colored area). Hues are placed on the artist's wheel; each
 * suggestion keeps the lead color's lightness and chroma, so it sits in the
 * same key as the art. Null when the palette has no hue to build on.
 */
export function suggestHarmonies(colors: HarmonyInput[]): Suggestions | null {
  let base = -1
  for (let i = 0; i < colors.length; i++) {
    if (colors[i].oklch.c < CHROMATIC_MIN) continue
    if (base < 0 || colors[i].share > colors[base].share) base = i
  }
  if (base < 0) return null
  const { l, c, h } = colors[base].oklch
  const baseAngle = toArtistHue(h)
  return {
    base,
    baseAngle,
    suggestions: SUGGESTED.map(({ id, title, offsets, note }) => ({
      id,
      title,
      note: `Add ${note}.`,
      colors: offsets.map((o) => {
        const angle = mod360(baseAngle + o)
        return { angle, hex: oklchToHex({ l, c, h: fromArtistHue(angle) }) }
      }),
    })),
  }
}
