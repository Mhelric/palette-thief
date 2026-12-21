/**
 * Color vision deficiency simulation. Pure.
 *
 * Uses the matrices of Machado, Oliveira and Fernandes (2009) at full
 * severity, applied to linear-light RGB. They model dichromacy: one of the
 * three cone types missing. Milder forms (anomalous trichromacy) see
 * somewhere between this and normal vision.
 */

import { hexToRgb, linearRgbToOklab, linearToSrgb, rgbToHex, SRGB_TO_LINEAR, type Oklab } from './color.ts'

export type VisionType = 'protan' | 'deutan' | 'tritan'

/** Row-major 3×3 matrices on linear RGB. Each row sums to 1, so grays stay gray. */
export const VISION_MATRICES: Record<VisionType, readonly number[]> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}

/** Two palette colors closer than this (OKLab distance) after simulation are hard to tell apart. */
export const CONFUSE_BELOW = 0.05
/** ...but only worth flagging when they were clearly different to begin with. */
export const DISTINCT_FROM = 0.08

/** Simulates one linear-light RGB color (0–1 channels, not clamped). */
export function simulateLinear(type: VisionType, r: number, g: number, b: number): [number, number, number] {
  const m = VISION_MATRICES[type]
  return [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b]
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function simulatedLab(type: VisionType, hex: string): Oklab {
  const [r, g, b] = hexToRgb(hex)
  const [sr, sg, sb] = simulateLinear(type, SRGB_TO_LINEAR[r], SRGB_TO_LINEAR[g], SRGB_TO_LINEAR[b])
  return linearRgbToOklab(clamp01(sr), clamp01(sg), clamp01(sb))
}

export function simulateHex(type: VisionType, hex: string): string {
  const [r, g, b] = hexToRgb(hex)
  const [sr, sg, sb] = simulateLinear(type, SRGB_TO_LINEAR[r], SRGB_TO_LINEAR[g], SRGB_TO_LINEAR[b])
  return rgbToHex(linearToSrgb(sr), linearToSrgb(sg), linearToSrgb(sb))
}

const distance = (p: Oklab, q: Oklab) => Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b)

export interface ConfusablePair {
  /** Indexes into the input list, a < b. */
  a: number
  b: number
  /** OKLab distance with normal vision, and with the simulated vision. */
  before: number
  after: number
}

/** Pairs of palette colors that look clearly different normally but nearly the same with this vision type. Closest first. */
export function confusablePairs(colors: { hex: string }[], type: VisionType): ConfusablePair[] {
  const normal = colors.map((c) => {
    const [r, g, b] = hexToRgb(c.hex)
    return linearRgbToOklab(SRGB_TO_LINEAR[r], SRGB_TO_LINEAR[g], SRGB_TO_LINEAR[b])
  })
  const seen = colors.map((c) => simulatedLab(type, c.hex))
  const pairs: ConfusablePair[] = []
  for (let a = 0; a < colors.length; a++) {
    for (let b = a + 1; b < colors.length; b++) {
      const before = distance(normal[a], normal[b])
      const after = distance(seen[a], seen[b])
      if (before >= DISTINCT_FROM && after < CONFUSE_BELOW) pairs.push({ a, b, before, after })
    }
  }
  return pairs.sort((p, q) => p.after - q.after)
}

/** Linear light (0–1, 4096 steps) to an sRGB byte, so the pixel loop never calls Math.pow. */
const LINEAR_TO_SRGB = /* @__PURE__ */ (() => {
  const table = new Uint8Array(4097)
  for (let i = 0; i <= 4096; i++) table[i] = linearToSrgb(i / 4096)
  return table
})()

/** Simulates a whole RGBA image. Alpha is kept. */
export function simulatePixels(type: VisionType, pixels: Uint8ClampedArray | Uint8Array): Uint8ClampedArray {
  const m = VISION_MATRICES[type]
  const out = new Uint8ClampedArray(pixels.length)
  const L = SRGB_TO_LINEAR
  const q = (v: number) => LINEAR_TO_SRGB[Math.round((v <= 0 ? 0 : v >= 1 ? 1 : v) * 4096)]
  for (let p = 0; p < pixels.length; p += 4) {
    const r = L[pixels[p]]
    const g = L[pixels[p + 1]]
    const b = L[pixels[p + 2]]
    out[p] = q(m[0] * r + m[1] * g + m[2] * b)
    out[p + 1] = q(m[3] * r + m[4] * g + m[5] * b)
    out[p + 2] = q(m[6] * r + m[7] * g + m[8] * b)
    out[p + 3] = pixels[p + 3]
  }
  return out
}
