import { describe, expect, it } from 'vitest'
import { rgbToOklab } from '../engine/color.ts'
import { REGION } from '../engine/study.ts'
import { bandLightness, bandOf, GRAY_FOR_L, renderTemperature, renderValues } from './studyRender.ts'

describe('GRAY_FOR_L', () => {
  it('maps OKLab lightness back to the same sRGB gray', () => {
    for (const g of [0, 37, 128, 200, 255]) {
      const l = Math.round(rgbToOklab(g, g, g).l * 255)
      expect(Math.abs(GRAY_FOR_L[l] - g)).toBeLessThanOrEqual(2)
    }
  })
})

describe('bands', () => {
  it('splits lightness into equal steps', () => {
    expect(bandOf(0, 3)).toBe(0)
    expect(bandOf(85, 3)).toBe(0)
    expect(bandOf(86, 3)).toBe(1)
    expect(bandOf(255, 3)).toBe(2)
    expect(bandOf(127, 2)).toBe(0)
    expect(bandOf(128, 2)).toBe(1)
  })

  it('draws the darkest band black and the lightest white', () => {
    expect(bandLightness(0, 4)).toBe(0)
    expect(bandLightness(3, 4)).toBe(255)
    expect(bandLightness(1, 3)).toBe(128)
  })
})

describe('renderValues', () => {
  const lightness = Uint8Array.from([10, 120, 200, 250, 0])
  const regions = Uint8Array.from([REGION.WARM, REGION.COOL, REGION.NEUTRAL, REGION.NEUTRAL | REGION.BACKDROP, REGION.EMPTY])

  it('draws grayscale and leaves empty pixels transparent', () => {
    const { rgba, bandShares } = renderValues(lightness, regions, null)
    expect(rgba[1 * 4]).toBe(GRAY_FOR_L[120])
    expect(rgba[1 * 4 + 3]).toBe(255)
    expect(rgba[4 * 4 + 3]).toBe(0)
    expect(bandShares).toEqual([])
  })

  it('draws notan bands and counts shares without the backdrop', () => {
    const { rgba, bandShares } = renderValues(lightness, regions, 2)
    expect(rgba[0]).toBe(0)
    expect(rgba[2 * 4]).toBe(255)
    expect(rgba[3 * 4]).toBe(255) // backdrop still drawn
    expect(bandShares[0]).toBeCloseTo(2 / 3)
    expect(bandShares[1]).toBeCloseTo(1 / 3)
  })
})

describe('renderTemperature', () => {
  it('keeps the focused class in color and grays the rest', () => {
    const pixels = Uint8ClampedArray.from([200, 50, 40, 255, 40, 70, 200, 255])
    const out = renderTemperature(pixels, Uint8Array.from([120, 110]), Uint8Array.from([REGION.WARM, REGION.COOL]), REGION.WARM)
    expect(Array.from(out.slice(0, 4))).toEqual([200, 50, 40, 255])
    expect(out[4]).toBe(out[5])
    expect(out[5]).toBe(out[6])
    expect(out[4]).toBeLessThan(80)
  })
})
