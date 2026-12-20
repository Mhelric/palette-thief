/**
 * Value and temperature study of an image. Pure: raw RGBA in, per-pixel maps
 * and summary numbers out, so it runs in the worker and in unit tests alike.
 *
 * Value = OKLab lightness L (0 black, 1 white). OKLab is built so equal steps
 * of L look like equal steps of lightness, which is what a value study needs.
 *
 * Temperature is a rule of thumb, applied per pixel:
 *   - neutral: chroma below NEUTRAL_CHROMA (grays, near-whites, near-blacks)
 *   - warm:    OKLCH hue from WARM_FROM° round through red to WARM_TO°
 *              (pinks, reds, oranges, yellows)
 *   - cool:    everything else (greens, cyans, blues, violets)
 */

import { oklabToRgb, rgbToHex } from './color.ts'
import { findBackdrop, toLabPixels, type BackgroundInfo } from './palette.ts'

export const NEUTRAL_CHROMA = 0.035
/** Hue (degrees) where warm starts, going round through red... */
export const WARM_FROM = 315
/** ...and where it ends, just past yellow. */
export const WARM_TO = 120
export const HISTOGRAM_BINS = 50

/** Region codes in StudyResult.regions. BACKDROP is a flag added to the others. */
export const REGION = { EMPTY: 0, WARM: 1, COOL: 2, NEUTRAL: 3, BACKDROP: 4 } as const

export type ValueKey = 'low' | 'mid' | 'high'

export interface ValueStats {
  /** Share of pixels in each of HISTOGRAM_BINS equal steps of L, dark to light. Sums to 1. */
  histogram: number[]
  mean: number
  /** 5th and 95th percentile of L: where "most of the image" sits. */
  low: number
  high: number
  key: ValueKey
}

export interface TemperatureShare {
  share: number
  /** Average color of these pixels, or null when there are none. */
  hex: string | null
}

export interface TemperatureStats {
  warm: TemperatureShare
  cool: TemperatureShare
  neutral: TemperatureShare
}

export interface StudyResult {
  width: number
  height: number
  /** The study copy itself, RGBA. */
  pixels: Uint8ClampedArray
  /** OKLab L per pixel, scaled to 0–255. */
  lightness: Uint8Array
  /** REGION code per pixel. */
  regions: Uint8Array
  background: BackgroundInfo
  /** Pixels counted in the stats (visible, and not backdrop when it is ignored). */
  pixelsStudied: number
  values: ValueStats
  temperature: TemperatureStats
}

export interface StudyOptions {
  ignoreBackground?: boolean
}

/** 1 warm, 2 cool or 3 neutral, from OKLCH chroma and hue (degrees). */
export function classifyTemperature(chroma: number, hue: number): 1 | 2 | 3 {
  if (chroma < NEUTRAL_CHROMA) return REGION.NEUTRAL
  return hue >= WARM_FROM || hue < WARM_TO ? REGION.WARM : REGION.COOL
}

/** Low-key pieces live in the darks, high-key in the lights. */
export function valueKey(mean: number): ValueKey {
  if (mean < 0.42) return 'low'
  if (mean > 0.68) return 'high'
  return 'mid'
}

export function studyPixels(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  { ignoreBackground = true }: StudyOptions = {},
): StudyResult {
  const total = width * height
  if (pixels.length !== total * 4) throw new Error('pixels must hold 4 bytes (RGBA) per pixel')

  const { lab, opaque, visible } = toLabPixels(pixels, total)
  const { mask, info: background } = ignoreBackground
    ? findBackdrop(lab, opaque, width, height, visible)
    : { mask: null, info: { detected: false, share: 0, hex: null } as BackgroundInfo }

  const lightness = new Uint8Array(total)
  const regions = new Uint8Array(total)
  const bins = new Float64Array(HISTOGRAM_BINS)
  // Per class (warm, cool, neutral): count and OKLab sums for the average color.
  const classCount = [0, 0, 0, 0]
  const classSum = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  let counted = 0
  let lSum = 0
  const toDeg = 180 / Math.PI

  for (let i = 0; i < total; i++) {
    if (!opaque[i]) continue
    const l = lab[i * 3]
    const a = lab[i * 3 + 1]
    const b = lab[i * 3 + 2]
    const lc = l < 0 ? 0 : l > 1 ? 1 : l
    lightness[i] = Math.round(lc * 255)
    const chroma = Math.sqrt(a * a + b * b)
    let hue = Math.atan2(b, a) * toDeg
    if (hue < 0) hue += 360
    const region = classifyTemperature(chroma, hue)
    if (mask && mask[i]) {
      regions[i] = region | REGION.BACKDROP
      continue
    }
    regions[i] = region
    counted++
    lSum += lc
    bins[Math.min(HISTOGRAM_BINS - 1, Math.floor(lc * HISTOGRAM_BINS))]++
    classCount[region]++
    classSum[region * 3] += l
    classSum[region * 3 + 1] += a
    classSum[region * 3 + 2] += b
  }

  const histogram = Array.from(bins, (n) => (counted ? n / counted : 0))
  const percentile = (p: number) => {
    let acc = 0
    for (let i = 0; i < HISTOGRAM_BINS; i++) {
      acc += histogram[i]
      if (acc >= p) return (i + 0.5) / HISTOGRAM_BINS
    }
    return 1
  }
  const mean = counted ? lSum / counted : 0

  const share = (region: 1 | 2 | 3): TemperatureShare => {
    const n = classCount[region]
    if (!n) return { share: 0, hex: null }
    const avg = { l: classSum[region * 3] / n, a: classSum[region * 3 + 1] / n, b: classSum[region * 3 + 2] / n }
    return { share: n / counted, hex: rgbToHex(...oklabToRgb(avg)) }
  }

  return {
    width,
    height,
    pixels,
    lightness,
    regions,
    background,
    pixelsStudied: counted,
    values: {
      histogram,
      mean,
      low: counted ? percentile(0.05) : 0,
      high: counted ? percentile(0.95) : 0,
      key: valueKey(mean),
    },
    temperature: { warm: share(REGION.WARM), cool: share(REGION.COOL), neutral: share(REGION.NEUTRAL) },
  }
}
