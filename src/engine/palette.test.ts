import { describe, expect, it } from 'vitest'
import { hexToRgb } from './color.ts'
import { extractPalette } from './palette.ts'

type Paint = (x: number, y: number) => string | null

/** Makes an RGBA buffer; paint returns a hex color, or null for transparent. */
function image(width: number, height: number, paint: Paint) {
  const px = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const hex = paint(x, y)
      const o = (y * width + x) * 4
      if (hex === null) continue
      const [r, g, b] = hexToRgb(hex)
      px.set([r, g, b, 255], o)
    }
  }
  return px
}

const RED = '#BB4C4E'
const GREEN = '#9FC38D'
const BROWN = '#48413B'
const WHITE = '#FFFFFF'

describe('extractPalette', () => {
  it('finds each color and how much of the image it covers', () => {
    // Vertical stripes: 50% red, 30% green, 20% brown.
    const px = image(100, 40, (x) => (x < 50 ? RED : x < 80 ? GREEN : BROWN))
    const { swatches, pixelsAnalyzed } = extractPalette(px, 100, 40, { colors: 3, ignoreBackground: false })
    expect(pixelsAnalyzed).toBe(4000)
    expect(swatches.map((s) => s.hex)).toEqual([RED, GREEN, BROWN])
    expect(swatches.map((s) => s.share)).toEqual([0.5, 0.3, 0.2])
  })

  it('places each swatch inside the region it came from', () => {
    const px = image(100, 40, (x) => (x < 50 ? RED : x < 80 ? GREEN : BROWN))
    const { swatches } = extractPalette(px, 100, 40, { colors: 3, ignoreBackground: false })
    const [red, green, brown] = swatches
    expect(red.position.x).toBeLessThan(0.5)
    expect(green.position.x).toBeGreaterThan(0.5)
    expect(green.position.x).toBeLessThan(0.8)
    expect(brown.position.x).toBeGreaterThan(0.8)
  })

  it('skips a flat backdrop touching the edges but keeps the same color inside the figure', () => {
    // White page, red figure in the middle, with a white "shirt" inside the red.
    const px = image(60, 60, (x, y) => {
      const inFigure = x >= 15 && x < 45 && y >= 15 && y < 45
      const inShirt = x >= 25 && x < 35 && y >= 25 && y < 35
      return inShirt ? WHITE : inFigure ? RED : WHITE
    })
    const { swatches, background, pixelsAnalyzed } = extractPalette(px, 60, 60, { colors: 2 })
    expect(background.detected).toBe(true)
    expect(background.hex).toBe(WHITE)
    expect(background.share).toBeCloseTo((3600 - 900) / 3600, 6)
    expect(pixelsAnalyzed).toBe(900)
    expect(swatches.map((s) => s.hex)).toEqual([RED, WHITE])
    expect(swatches[1].share).toBeCloseTo(100 / 900, 6)
  })

  it('does not call a busy, varied border a backdrop', () => {
    const px = image(40, 40, (x, y) => ((x + y) % 2 ? RED : GREEN))
    const { background } = extractPalette(px, 40, 40, { colors: 2 })
    expect(background.detected).toBe(false)
    expect(background.share).toBe(0)
  })

  it('keeps everything when the "backdrop" would leave almost nothing', () => {
    const px = image(50, 50, (x, y) => (x === 25 && y === 25 ? RED : WHITE))
    const { background, pixelsAnalyzed } = extractPalette(px, 50, 50, { colors: 2 })
    expect(background.detected).toBe(false)
    expect(pixelsAnalyzed).toBe(2500)
  })

  it('ignores transparent pixels', () => {
    const px = image(20, 20, (x) => (x < 10 ? null : GREEN))
    const { swatches, pixelsAnalyzed } = extractPalette(px, 20, 20, { colors: 4, ignoreBackground: false })
    expect(pixelsAnalyzed).toBe(200)
    expect(swatches).toHaveLength(1)
    expect(swatches[0].hex).toBe(GREEN)
    expect(swatches[0].share).toBe(1)
  })

  it('gives the same palette every time for the same image', () => {
    const px = image(64, 64, (x, y) => `#${((x * 4) & 255).toString(16).padStart(2, '0')}${((y * 4) & 255).toString(16).padStart(2, '0')}80`)
    const a = extractPalette(px, 64, 64, { colors: 6 })
    const b = extractPalette(px, 64, 64, { colors: 6 })
    expect(a).toEqual(b)
    expect(a.swatches).toHaveLength(6)
    const sum = a.swatches.reduce((t, s) => t + s.share, 0)
    expect(sum).toBeCloseTo(1, 10)
  })

  it('rejects an out-of-range color count', () => {
    const px = image(4, 4, () => RED)
    expect(() => extractPalette(px, 4, 4, { colors: 0 })).toThrow(RangeError)
    expect(() => extractPalette(px, 4, 4, { colors: 17 })).toThrow(RangeError)
    expect(() => extractPalette(px, 5, 4)).toThrow()
  })
})
