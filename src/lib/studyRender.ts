/**
 * Turns a study's per-pixel maps into RGBA pixels for display. Pure array
 * work, so it is unit-tested without a canvas.
 */

import { linearToSrgb } from '../engine/color.ts'
import { REGION } from '../engine/study.ts'

/** sRGB gray level that has OKLab lightness L (as 0–255). For grays, L = cbrt(linear). */
export const GRAY_FOR_L = /* @__PURE__ */ (() => {
  const lut = new Uint8Array(256)
  for (let i = 0; i < 256; i++) lut[i] = linearToSrgb((i / 255) ** 3)
  return lut
})()

export const MIN_BANDS = 2
export const MAX_BANDS = 5

/** Band (0 = darkest) that a lightness falls in, for equal steps of L. */
export function bandOf(lightness: number, bands: number): number {
  return Math.min(bands - 1, Math.floor((lightness / 256) * bands))
}

/** The display lightness of a band: black for the first, white for the last. */
export function bandLightness(band: number, bands: number): number {
  return Math.round((band / (bands - 1)) * 255)
}

export interface ValueRender {
  rgba: Uint8ClampedArray
  /** With bands: share of the studied pixels (not backdrop) in each band, darkest first. */
  bandShares: number[]
}

/** Grayscale (bands = null) or notan bands. The backdrop is drawn too, but left out of bandShares. */
export function renderValues(lightness: Uint8Array, regions: Uint8Array, bands: number | null): ValueRender {
  const n = lightness.length
  const rgba = new Uint8ClampedArray(n * 4)
  const counts = new Array<number>(bands ?? 0).fill(0)
  let counted = 0
  for (let i = 0; i < n; i++) {
    const region = regions[i]
    if (region === REGION.EMPTY) continue
    const l = lightness[i]
    let g: number
    if (bands) {
      const band = bandOf(l, bands)
      g = GRAY_FOR_L[bandLightness(band, bands)]
      if (!(region & REGION.BACKDROP)) {
        counts[band]++
        counted++
      }
    } else {
      g = GRAY_FOR_L[l]
    }
    const p = i * 4
    rgba[p] = g
    rgba[p + 1] = g
    rgba[p + 2] = g
    rgba[p + 3] = 255
  }
  return { rgba, bandShares: counts.map((c) => (counted ? c / counted : 0)) }
}

/**
 * Temperature map: pixels of the focused class keep their own color; all
 * others turn into a dim gray, so the only color on screen is the image's.
 */
export function renderTemperature(
  pixels: Uint8ClampedArray,
  lightness: Uint8Array,
  regions: Uint8Array,
  focus: 1 | 2 | 3,
): Uint8ClampedArray {
  const n = lightness.length
  const rgba = new Uint8ClampedArray(n * 4)
  for (let i = 0; i < n; i++) {
    const region = regions[i]
    if (region === REGION.EMPTY) continue
    const p = i * 4
    if (region === focus) {
      rgba[p] = pixels[p]
      rgba[p + 1] = pixels[p + 1]
      rgba[p + 2] = pixels[p + 2]
    } else {
      const g = Math.round(GRAY_FOR_L[lightness[i]] * 0.35 + 16)
      rgba[p] = g
      rgba[p + 1] = g
      rgba[p + 2] = g
    }
    rgba[p + 3] = 255
  }
  return rgba
}
