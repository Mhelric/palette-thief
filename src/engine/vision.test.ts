import { describe, expect, it } from 'vitest'
import { hexToRgb } from './color.ts'
import { confusablePairs, simulateHex, simulatePixels, VISION_MATRICES } from './vision.ts'

describe('vision simulation', () => {
  it('keeps grays, black and white unchanged', () => {
    for (const type of ['protan', 'deutan', 'tritan'] as const) {
      for (const hex of ['#000000', '#777777', '#FFFFFF']) expect(simulateHex(type, hex)).toBe(hex)
      const m = VISION_MATRICES[type]
      for (let row = 0; row < 3; row++) expect(m[row * 3] + m[row * 3 + 1] + m[row * 3 + 2]).toBeCloseTo(1, 4)
    }
  })

  it('flags red and green for red-green deficiencies only', () => {
    const colors = [{ hex: '#CC3333' }, { hex: '#339933' }]
    expect(confusablePairs(colors, 'deutan')).toHaveLength(1)
    expect(confusablePairs(colors, 'tritan')).toHaveLength(0)
  })

  it('flags blue and teal for tritanopia', () => {
    const pairs = confusablePairs([{ hex: '#3355CC' }, { hex: '#317A6A' }, { hex: '#CC3333' }], 'tritan')
    expect(pairs.map((p) => [p.a, p.b])).toEqual([[0, 1]])
    expect(pairs[0].after).toBeLessThan(pairs[0].before)
  })

  it('never flags colors that already looked alike', () => {
    expect(confusablePairs([{ hex: '#808080' }, { hex: '#848484' }], 'deutan')).toHaveLength(0)
  })

  it('simulates pixels like single colors, keeping alpha', () => {
    const out = simulatePixels('deutan', new Uint8ClampedArray([204, 51, 51, 200, 119, 119, 119, 255]))
    // The pixel path uses a lookup table, so allow one step of rounding per channel.
    const want = hexToRgb(simulateHex('deutan', '#CC3333'))
    for (let i = 0; i < 3; i++) expect(Math.abs(out[i] - want[i])).toBeLessThanOrEqual(1)
    expect(out[3]).toBe(200)
    expect([out[4], out[5], out[6]]).toEqual([119, 119, 119])
  })
})
