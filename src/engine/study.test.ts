import { describe, expect, it } from 'vitest'
import { rgbToOklab, oklabToOklch } from './color.ts'
import { classifyTemperature, HISTOGRAM_BINS, REGION, studyPixels, valueKey } from './study.ts'

type RGB = [number, number, number]

/** Builds an RGBA image from a function of (x, y). */
function image(width: number, height: number, at: (x: number, y: number) => RGB | null) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = at(x, y)
      if (!c) continue
      const p = (y * width + x) * 4
      pixels.set([...c, 255], p)
    }
  }
  return pixels
}

const temperatureOf = (rgb: RGB) => {
  const { c, h } = oklabToOklch(rgbToOklab(...rgb))
  return classifyTemperature(c, h)
}

describe('classifyTemperature', () => {
  it('calls reds, oranges, yellows, skin and pinks warm', () => {
    for (const rgb of [
      [220, 40, 40],
      [240, 140, 30],
      [235, 210, 40],
      [224, 172, 140],
      [230, 90, 170],
    ] as RGB[]) {
      expect(temperatureOf(rgb), rgb.join(',')).toBe(REGION.WARM)
    }
  })

  it('calls greens, cyans, blues and violets cool', () => {
    for (const rgb of [
      [60, 170, 70],
      [40, 190, 200],
      [40, 80, 220],
      [120, 60, 200],
    ] as RGB[]) {
      expect(temperatureOf(rgb), rgb.join(',')).toBe(REGION.COOL)
    }
  })

  it('calls grays, black and white neutral', () => {
    for (const rgb of [
      [0, 0, 0],
      [128, 128, 128],
      [255, 255, 255],
      [120, 118, 115],
    ] as RGB[]) {
      expect(temperatureOf(rgb), rgb.join(',')).toBe(REGION.NEUTRAL)
    }
  })
})

describe('valueKey', () => {
  it('reads dark, middle and light images', () => {
    expect(valueKey(0.3)).toBe('low')
    expect(valueKey(0.55)).toBe('mid')
    expect(valueKey(0.8)).toBe('high')
  })
})

describe('studyPixels', () => {
  it('measures lightness and builds a histogram that sums to 1', () => {
    // Left half black, right half white.
    const px = image(20, 10, (x) => (x < 10 ? [0, 0, 0] : [255, 255, 255]))
    const s = studyPixels(px, 20, 10, { ignoreBackground: false })
    expect(s.lightness[0]).toBe(0)
    expect(s.lightness[19]).toBe(255)
    expect(s.values.histogram).toHaveLength(HISTOGRAM_BINS)
    expect(s.values.histogram.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
    expect(s.values.histogram[0]).toBeCloseTo(0.5)
    expect(s.values.histogram[HISTOGRAM_BINS - 1]).toBeCloseTo(0.5)
    expect(s.values.mean).toBeCloseTo(0.5, 2)
    expect(s.values.low).toBeLessThan(0.05)
    expect(s.values.high).toBeGreaterThan(0.95)
  })

  it('splits warm, cool and neutral with their average colors', () => {
    // Columns: 5 red, 3 blue, 2 gray.
    const px = image(10, 4, (x) => (x < 5 ? [200, 50, 40] : x < 8 ? [40, 70, 200] : [128, 128, 128]))
    const { temperature: t } = studyPixels(px, 10, 4, { ignoreBackground: false })
    expect(t.warm.share).toBeCloseTo(0.5)
    expect(t.cool.share).toBeCloseTo(0.3)
    expect(t.neutral.share).toBeCloseTo(0.2)
    expect(t.warm.hex).toBe('#C83228')
    expect(t.cool.hex).toBe('#2846C8')
    expect(t.neutral.hex).toBe('#808080')
  })

  it('leaves the backdrop out of the stats but keeps it in the maps', () => {
    // White page with a dark-red 10x10 figure in the middle.
    const px = image(30, 30, (x, y) => (x >= 10 && x < 20 && y >= 10 && y < 20 ? [120, 20, 30] : [255, 255, 255]))
    const s = studyPixels(px, 30, 30)
    expect(s.background.detected).toBe(true)
    expect(s.pixelsStudied).toBe(100)
    expect(s.temperature.warm.share).toBe(1)
    expect(s.temperature.neutral.share).toBe(0)
    expect(s.values.key).toBe('low')
    expect(s.regions[0]).toBe(REGION.NEUTRAL | REGION.BACKDROP)
    expect(s.regions[15 * 30 + 15]).toBe(REGION.WARM)
    expect(s.lightness[0]).toBe(255)

    const all = studyPixels(px, 30, 30, { ignoreBackground: false })
    expect(all.pixelsStudied).toBe(900)
    expect(all.values.key).toBe('high')
  })

  it('skips transparent pixels everywhere', () => {
    const px = image(4, 1, (x) => (x < 2 ? [255, 0, 0] : null))
    const s = studyPixels(px, 4, 1, { ignoreBackground: false })
    expect(s.pixelsStudied).toBe(2)
    expect(s.regions[3]).toBe(REGION.EMPTY)
    expect(s.temperature.warm.share).toBe(1)
  })

  it('handles an image with nothing visible', () => {
    const s = studyPixels(new Uint8ClampedArray(16), 2, 2)
    expect(s.pixelsStudied).toBe(0)
    expect(s.values.histogram.every((v) => v === 0)).toBe(true)
    expect(s.temperature.warm).toEqual({ share: 0, hex: null })
  })
})
