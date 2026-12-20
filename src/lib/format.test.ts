import { describe, expect, it } from 'vitest'
import { lchLabel, percent, shortName } from './format.ts'

describe('format helpers', () => {
  it('formats shares as percentages', () => {
    expect(percent(0.1972)).toBe('19.7%')
    expect(percent(1)).toBe('100.0%')
    expect(percent(0.0004)).toBe('<0.1%')
    expect(percent(0)).toBe('0.0%')
  })

  it('labels OKLCH, hiding hue for grays', () => {
    expect(lchLabel({ l: 0.5612, c: 0.1441, h: 22.4 })).toBe('L 56  C 0.14  H 22°')
    expect(lchLabel({ l: 0.65, c: 0.012, h: 82 })).toBe('L 65  C 0.01  H —')
  })

  it('shortens long file names but keeps the extension', () => {
    expect(shortName('C:\\art\\velimer.png')).toBe('velimer.png')
    expect(shortName('a-really-long-file-name-from-a-camera-roll.jpeg', 20)).toBe('a-really-long-….jpeg')
  })
})
