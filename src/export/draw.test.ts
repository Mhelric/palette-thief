import { describe, expect, it } from 'vitest'
import { chipWidths, coverCrop, labelColorFor } from './draw.ts'

describe('share card layout', () => {
  it('sizes chips by share, keeps a minimum and sums exactly', () => {
    const w = chipWidths([0.5, 0.3, 0.19, 0.01], 1080, 24)
    expect(w.reduce((a, b) => a + b, 0)).toBe(1080)
    expect(Math.min(...w)).toBeGreaterThanOrEqual(24)
    expect(w[0]).toBeGreaterThan(w[1])
    expect(chipWidths([], 1080, 24)).toEqual([])
  })

  it('never lets the minimum overflow the strip', () => {
    const w = chipWidths(Array(100).fill(0.01), 1080, 24)
    expect(w.reduce((a, b) => a + b, 0)).toBe(1080)
  })

  it('crops a portrait to fill the box, biased toward the top', () => {
    const c = coverCrop(1200, 1600, 1080, 900)
    expect(c.sw).toBe(1200)
    expect(c.sh).toBe(1000)
    expect(c.sx).toBe(0)
    expect(c.sy).toBeCloseTo(180)
  })

  it('crops a landscape evenly from the sides', () => {
    const c = coverCrop(1600, 900, 1080, 900)
    expect(c.sh).toBe(900)
    expect(c.sx).toBeCloseTo((1600 - 1080) / 2)
  })

  it('picks readable label colors', () => {
    expect(labelColorFor('#ECECEA')).toBe('#111111')
    expect(labelColorFor('#3E352E')).toBe('#ffffff')
    expect(labelColorFor('#BC4D4E')).toBe('#ffffff')
    // A muted mid-tone where white falls under 4.5:1 but near-black clears it.
    expect(labelColorFor('#8F766E')).toBe('#111111')
  })
})
