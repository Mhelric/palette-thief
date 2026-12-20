/**
 * Palette extraction from raw RGBA pixels. Pure: no DOM, no canvas, so it runs
 * the same in the worker and in unit tests.
 *
 * Steps:
 *   1. Optionally find a flat backdrop touching the image edges and drop it.
 *   2. Bin the remaining pixels (32 levels per channel) and keep each bin's
 *      exact mean color in OKLab, its pixel count and one sample position.
 *   3. Weighted k-means++ on the bins.
 *   4. Turn clusters into swatches: color, share, OKLCH and where it lives.
 */

import { oklabToOklch, oklabToRgb, rgbToHex, SRGB_TO_LINEAR, type Oklab, type Oklch } from './color.ts'
import { createRng, kmeans } from './kmeans.ts'

export const MIN_COLORS = 1
export const MAX_COLORS = 16

export interface PaletteOptions {
  /** How many colors to extract. Default 8. */
  colors?: number
  /** Skip a flat backdrop that touches the edges (e.g. white behind character art). Default true. */
  ignoreBackground?: boolean
  /** Seed for k-means++, so results are repeatable. Default 1. */
  seed?: number
}

export interface Swatch {
  hex: string
  rgb: [number, number, number]
  oklab: Oklab
  oklch: Oklch
  /** Fraction (0–1) of the analyzed pixels this color covers. */
  share: number
  /** Where a typical pixel of this color sits, as fractions (0–1) of width and height. */
  position: { x: number; y: number }
}

export interface BackgroundInfo {
  detected: boolean
  /** Fraction (0–1) of the visible pixels that were skipped as backdrop. */
  share: number
  hex: string | null
}

export interface PaletteResult {
  swatches: Swatch[]
  width: number
  height: number
  /** Pixels that went into the palette (after transparency and backdrop removal). */
  pixelsAnalyzed: number
  background: BackgroundInfo
}

/** Pixels with alpha below this are treated as empty. */
const ALPHA_CUTOFF = 128
/** Backdrop must cover more than this much of the border to count. */
const BACKGROUND_MIN_BORDER = 0.6
/** ...and at least this much of the visible image (ignores thin frames). */
const BACKGROUND_MIN_AREA = 0.05
/** OKLab distance within which a pixel matches the backdrop color (squared). */
const BACKGROUND_TOLERANCE_SQ = 0.035 ** 2
/** Never drop so much backdrop that almost nothing is left to analyze. */
const MIN_FOREGROUND = 0.02

export function toOklab(r: number, g: number, b: number, out: Float64Array, o: number): void {
  const lr = SRGB_TO_LINEAR[r]
  const lg = SRGB_TO_LINEAR[g]
  const lb = SRGB_TO_LINEAR[b]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  out[o] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  out[o + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  out[o + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
}

const binKey = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)

/**
 * Finds a flat backdrop: the dominant border color, then a flood fill from the
 * edges through pixels close to that color. Only regions connected to the
 * edges are removed, so a white shirt inside the figure is kept.
 */
export function detectBackground(
  lab: Float64Array,
  opaque: Uint8Array,
  width: number,
  height: number,
): { mask: Uint8Array; color: Oklab | null } {
  const mask = new Uint8Array(width * height)
  const border: number[] = []
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x)
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1)
  const edge = border.filter((i) => opaque[i])
  if (edge.length === 0) return { mask, color: null }

  // Dominant border color: the most common coarse bin, averaged.
  const counts = new Map<number, number[]>()
  for (const i of edge) {
    const key =
      (Math.round(lab[i * 3] * 20) << 12) | ((Math.round(lab[i * 3 + 1] * 20) + 32) << 6) | (Math.round(lab[i * 3 + 2] * 20) + 32)
    const list = counts.get(key)
    if (list) list.push(i)
    else counts.set(key, [i])
  }
  let top: number[] = []
  for (const list of counts.values()) if (list.length > top.length) top = list
  const ref: Oklab = { l: 0, a: 0, b: 0 }
  for (const i of top) {
    ref.l += lab[i * 3]
    ref.a += lab[i * 3 + 1]
    ref.b += lab[i * 3 + 2]
  }
  ref.l /= top.length
  ref.a /= top.length
  ref.b /= top.length

  const matches = (i: number) => {
    const dl = lab[i * 3] - ref.l
    const da = lab[i * 3 + 1] - ref.a
    const db = lab[i * 3 + 2] - ref.b
    return opaque[i] === 1 && dl * dl + da * da + db * db <= BACKGROUND_TOLERANCE_SQ
  }

  const seeds = edge.filter(matches)
  if (seeds.length / edge.length <= BACKGROUND_MIN_BORDER) return { mask, color: null }

  // Breadth-first flood fill (4-connected) from every matching edge pixel.
  const queue = new Int32Array(width * height)
  let head = 0
  let tail = 0
  for (const i of seeds) {
    if (!mask[i]) {
      mask[i] = 1
      queue[tail++] = i
    }
  }
  const visit = (j: number) => {
    if (!mask[j] && matches(j)) {
      mask[j] = 1
      queue[tail++] = j
    }
  }
  while (head < tail) {
    const i = queue[head++]
    const x = i % width
    const y = (i - x) / width
    if (x > 0) visit(i - 1)
    if (x < width - 1) visit(i + 1)
    if (y > 0) visit(i - width)
    if (y < height - 1) visit(i + width)
  }
  return { mask, color: ref }
}

/**
 * Runs backdrop detection and keeps the result only when it is a real
 * backdrop: big enough to matter, and leaving enough of the image to analyze.
 */
export function findBackdrop(
  lab: Float64Array,
  opaque: Uint8Array,
  width: number,
  height: number,
  visible: number,
): { mask: Uint8Array | null; info: BackgroundInfo } {
  const none = { mask: null, info: { detected: false, share: 0, hex: null } }
  if (visible === 0) return none
  const { mask, color } = detectBackground(lab, opaque, width, height)
  let removed = 0
  for (let i = 0; i < mask.length; i++) removed += mask[i]
  if (!color || removed / visible < BACKGROUND_MIN_AREA || (visible - removed) / visible < MIN_FOREGROUND) return none
  return { mask, info: { detected: true, share: removed / visible, hex: rgbToHex(...oklabToRgb(color)) } }
}

/** Per-pixel OKLab (3 floats per pixel) and which pixels are visible. */
export function toLabPixels(pixels: Uint8ClampedArray | Uint8Array, total: number) {
  const lab = new Float64Array(total * 3)
  const opaque = new Uint8Array(total)
  let visible = 0
  for (let i = 0; i < total; i++) {
    const p = i * 4
    if (pixels[p + 3] < ALPHA_CUTOFF) continue
    opaque[i] = 1
    visible++
    toOklab(pixels[p], pixels[p + 1], pixels[p + 2], lab, i * 3)
  }
  return { lab, opaque, visible }
}

export function extractPalette(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  { colors = 8, ignoreBackground = true, seed = 1 }: PaletteOptions = {},
): PaletteResult {
  if (!Number.isInteger(colors) || colors < MIN_COLORS || colors > MAX_COLORS) {
    throw new RangeError(`colors must be a whole number from ${MIN_COLORS} to ${MAX_COLORS}`)
  }
  const total = width * height
  if (pixels.length !== total * 4) throw new Error('pixels must hold 4 bytes (RGBA) per pixel')

  // Per-pixel OKLab, plus which pixels are visible at all.
  const { lab, opaque, visible } = toLabPixels(pixels, total)

  // Backdrop.
  const { mask: skip, info: background } = ignoreBackground
    ? findBackdrop(lab, opaque, width, height, visible)
    : { mask: null, info: { detected: false, share: 0, hex: null } as BackgroundInfo }

  // Bin pixels: exact mean OKLab per bin, count, and a random sample position.
  const rng = createRng(seed ^ 0x9e3779b9)
  const binIndex = new Int32Array(32768).fill(-1)
  const sums: number[] = []
  const counts: number[] = []
  const samples: number[] = []
  let analyzed = 0
  for (let i = 0; i < total; i++) {
    if (!opaque[i] || (skip && skip[i])) continue
    analyzed++
    const p = i * 4
    const key = binKey(pixels[p], pixels[p + 1], pixels[p + 2])
    let b = binIndex[key]
    if (b === -1) {
      b = binIndex[key] = counts.length
      counts.push(0)
      sums.push(0, 0, 0)
      samples.push(i)
    }
    counts[b]++
    sums[b * 3] += lab[i * 3]
    sums[b * 3 + 1] += lab[i * 3 + 1]
    sums[b * 3 + 2] += lab[i * 3 + 2]
    // Reservoir sampling keeps a uniformly random pixel per bin.
    if (rng() * counts[b] < 1) samples[b] = i
  }

  const bins = counts.length
  const points = new Float64Array(bins * 3)
  const weights = new Float64Array(bins)
  for (let b = 0; b < bins; b++) {
    weights[b] = counts[b]
    points[b * 3] = sums[b * 3] / counts[b]
    points[b * 3 + 1] = sums[b * 3 + 1] / counts[b]
    points[b * 3 + 2] = sums[b * 3 + 2] / counts[b]
  }

  const { centroids, clusterWeights, assignments } = kmeans({ points, weights, k: colors, seed })

  const swatches: Swatch[] = []
  for (let c = 0; c < clusterWeights.length; c++) {
    if (clusterWeights[c] === 0) continue
    const oklab: Oklab = { l: centroids[c * 3], a: centroids[c * 3 + 1], b: centroids[c * 3 + 2] }

    // Position: the closest bin to the centroid among the cluster's sizeable
    // bins (>= 1% of it), so pins land on real areas, not stray pixels.
    let best = -1
    let bestD = Infinity
    let fallback = -1
    let fallbackD = Infinity
    for (let b = 0; b < bins; b++) {
      if (assignments[b] !== c) continue
      const dl = points[b * 3] - oklab.l
      const da = points[b * 3 + 1] - oklab.a
      const db = points[b * 3 + 2] - oklab.b
      const d = dl * dl + da * da + db * db
      if (d < fallbackD) {
        fallbackD = d
        fallback = b
      }
      if (weights[b] >= clusterWeights[c] * 0.01 && d < bestD) {
        bestD = d
        best = b
      }
    }
    const pixel = samples[best === -1 ? fallback : best]
    const x = pixel % width
    const y = (pixel - x) / width

    const rgb = oklabToRgb(oklab)
    swatches.push({
      hex: rgbToHex(...rgb),
      rgb,
      oklab,
      oklch: oklabToOklch(oklab),
      share: clusterWeights[c] / analyzed,
      position: { x: (x + 0.5) / width, y: (y + 0.5) / height },
    })
  }
  swatches.sort((p, q) => q.share - p.share)

  return { swatches, width, height, pixelsAnalyzed: analyzed, background }
}
