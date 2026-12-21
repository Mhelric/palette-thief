import { describe, expect, it } from 'vitest'
import { hexToRgb, oklabToOklch, oklabToRgb, oklchToHex, rgbToHex, rgbToOklab } from './color.ts'

describe('OKLab conversions', () => {
  it('matches the published reference values', () => {
    // Values from Björn Ottosson's OKLab reference implementation.
    const white = rgbToOklab(255, 255, 255)
    expect(white.l).toBeCloseTo(1, 4)
    expect(white.a).toBeCloseTo(0, 4)
    expect(white.b).toBeCloseTo(0, 4)

    const red = rgbToOklab(255, 0, 0)
    expect(red.l).toBeCloseTo(0.62796, 4)
    expect(red.a).toBeCloseTo(0.22486, 4)
    expect(red.b).toBeCloseTo(0.12585, 4)

    const black = rgbToOklab(0, 0, 0)
    expect(black.l).toBeCloseTo(0, 6)
  })

  it('round-trips every sRGB color it is given', () => {
    let seed = 42
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % 256
    for (let i = 0; i < 2000; i++) {
      const rgb: [number, number, number] = [rand(), rand(), rand()]
      expect(oklabToRgb(rgbToOklab(...rgb))).toEqual(rgb)
    }
  })

  it('gives grays zero chroma and colors a hue in degrees', () => {
    expect(oklabToOklch(rgbToOklab(128, 128, 128)).c).toBeLessThan(1e-4)
    const red = oklabToOklch(rgbToOklab(255, 0, 0))
    expect(red.h).toBeCloseTo(29.23, 1)
    expect(red.c).toBeCloseTo(0.2577, 3)
  })
})

describe('hex helpers', () => {
  it('formats and parses six-digit hex', () => {
    expect(rgbToHex(187, 76, 78)).toBe('#BB4C4E')
    expect(hexToRgb('#bb4c4e')).toEqual([187, 76, 78])
    expect(() => hexToRgb('#fff')).toThrow()
  })
})

describe('oklchToHex', () => {
  it('round-trips colors inside sRGB', () => {
    for (const hex of ['#CC3333', '#317A6A', '#E2C371', '#000000', '#FFFFFF']) {
      expect(oklchToHex(oklabToOklch(rgbToOklab(...hexToRgb(hex))))).toBe(hex)
    }
  })

  it('pulls an out-of-gamut color in by chroma, keeping its hue', () => {
    const hex = oklchToHex({ l: 0.7, c: 0.4, h: 150 })
    const got = oklabToOklch(rgbToOklab(...hexToRgb(hex)))
    expect(Math.abs(got.h - 150)).toBeLessThan(3)
    expect(got.c).toBeLessThan(0.4)
    expect(Math.abs(got.l - 0.7)).toBeLessThan(0.02)
  })
})
