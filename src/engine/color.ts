/**
 * Color math. OKLab is the working space: distances in it track how different
 * two colors look to people, which plain RGB distances do not.
 * Reference: https://bottosson.github.io/posts/oklab/
 */

export interface Oklab {
  l: number
  a: number
  b: number
}

export interface Oklch {
  /** Lightness, 0 (black) to 1 (white). */
  l: number
  /** Chroma, 0 (gray) to about 0.37 for the most vivid sRGB colors. */
  c: number
  /** Hue angle in degrees, 0 to 360. Meaningless when chroma is near 0. */
  h: number
}

/** sRGB channel 0–255 to linear light 0–1. */
export function srgbToLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Linear light 0–1 to sRGB channel 0–255 (rounded, clamped). */
export function linearToSrgb(value: number): number {
  const v = Math.min(1, Math.max(0, value))
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
  return Math.round(c * 255)
}

/** 256-entry lookup so the hot pixel loop never calls Math.pow. */
export const SRGB_TO_LINEAR = /* @__PURE__ */ (() => {
  const table = new Float64Array(256)
  for (let i = 0; i < 256; i++) table[i] = srgbToLinear(i)
  return table
})()

export function linearRgbToOklab(r: number, g: number, b: number): Oklab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

export function rgbToOklab(r: number, g: number, b: number): Oklab {
  return linearRgbToOklab(SRGB_TO_LINEAR[r], SRGB_TO_LINEAR[g], SRGB_TO_LINEAR[b])
}

/** OKLab to linear-light RGB, not clamped: values outside 0–1 mean the color is outside sRGB. */
export function oklabToLinearRgb({ l, a, b }: Oklab): [number, number, number] {
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
}

/** OKLab to sRGB 0–255. Out-of-gamut colors are clamped per channel. */
export function oklabToRgb(lab: Oklab): [number, number, number] {
  const [r, g, b] = oklabToLinearRgb(lab)
  return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(b)]
}

export function oklchToOklab({ l, c, h }: Oklch): Oklab {
  const t = (h * Math.PI) / 180
  return { l, a: c * Math.cos(t), b: c * Math.sin(t) }
}

const inGamut = (rgb: number[]) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4)

/**
 * OKLCH to HEX, keeping lightness and hue. A color outside sRGB loses chroma
 * until it fits, so it stays the same hue instead of shifting like a clamp does.
 */
export function oklchToHex({ l, c, h }: Oklch): string {
  const lightness = Math.min(1, Math.max(0, l))
  let chroma = Math.max(0, c)
  if (!inGamut(oklabToLinearRgb(oklchToOklab({ l: lightness, c: chroma, h })))) {
    let lo = 0
    let hi = chroma
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (inGamut(oklabToLinearRgb(oklchToOklab({ l: lightness, c: mid, h })))) lo = mid
      else hi = mid
    }
    chroma = lo
  }
  return rgbToHex(...oklabToRgb(oklchToOklab({ l: lightness, c: chroma, h })))
}

export function oklabToOklch({ l, a, b }: Oklab): Oklch {
  const c = Math.hypot(a, b)
  const h = c < 1e-7 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  return { l, c, h }
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) throw new Error(`Not a 6-digit hex color: ${hex}`)
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Squared Euclidean distance in OKLab (cheap; fine for comparisons). */
export function distanceSq(p: Oklab, q: Oklab): number {
  const dl = p.l - q.l
  const da = p.a - q.a
  const db = p.b - q.b
  return dl * dl + da * da + db * db
}
