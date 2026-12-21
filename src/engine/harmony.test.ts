import { describe, expect, it } from 'vitest'
import { hexToRgb, oklabToOklch, rgbToOklab } from './color.ts'
import { analyzeHarmony, ARTIST_LANDMARKS, artistHueName, fromArtistHue, hueDistance, suggestHarmonies, toArtistHue, type HarmonyInput } from './harmony.ts'

/** Inverse of toArtistHue, for building palettes at exact artist-wheel angles. */
function oklchHueFor(artist: number): number {
  for (let i = 1; i < ARTIST_LANDMARKS.length; i++) {
    const [h0, a0] = ARTIST_LANDMARKS[i - 1]
    const [h1, a1] = ARTIST_LANDMARKS[i]
    if (artist <= a1) return (h0 + ((artist - a0) / (a1 - a0)) * (h1 - h0)) % 360
  }
  return ARTIST_LANDMARKS[0][0]
}

/** [artist angle, share] pairs to palette entries with a healthy chroma. */
const atAngles = (...entries: [number, number][]): HarmonyInput[] =>
  entries.map(([angle, share]) => ({ oklch: { l: 0.6, c: 0.15, h: oklchHueFor(angle) }, share }))

const fromHex = (...entries: [string, number][]): HarmonyInput[] =>
  entries.map(([hex, share]) => ({ oklch: oklabToOklch(rgbToOklab(...hexToRgb(hex))), share }))

describe('artist wheel', () => {
  it('puts the primaries a third of a turn apart', () => {
    expect(toArtistHue(oklabToOklch(rgbToOklab(255, 0, 0)).h)).toBeCloseTo(0, 0)
    expect(toArtistHue(oklabToOklch(rgbToOklab(255, 255, 0)).h)).toBeCloseTo(120, 0)
    expect(toArtistHue(oklabToOklch(rgbToOklab(0, 0, 255)).h)).toBeCloseTo(240, 0)
  })

  it('places red opposite green and yellow opposite violet, like a painter expects', () => {
    const red = toArtistHue(oklabToOklch(rgbToOklab(220, 30, 30)).h)
    const green = toArtistHue(oklabToOklch(rgbToOklab(0, 160, 0)).h)
    const yellow = toArtistHue(oklabToOklch(rgbToOklab(255, 255, 0)).h)
    const violet = toArtistHue(oklabToOklch(rgbToOklab(128, 0, 128)).h)
    expect(hueDistance(red, green)).toBeGreaterThan(165)
    expect(hueDistance(yellow, violet)).toBeGreaterThan(165)
  })

  it('is continuous and increasing all the way round', () => {
    let previous = toArtistHue(29.2)
    let turned = 0
    for (let h = 30; h < 389; h++) {
      const a = toArtistHue(h % 360)
      const step = (a - previous + 360) % 360
      expect(step).toBeGreaterThan(0)
      expect(step).toBeLessThan(3)
      turned += step
      previous = a
    }
    expect(turned).toBeGreaterThan(355)
  })

  it('names hues by the 12 classic steps', () => {
    expect(artistHueName(2)).toBe('reds')
    expect(artistHueName(358)).toBe('reds')
    expect(artistHueName(120)).toBe('yellows')
    expect(artistHueName(185)).toBe('greens')
    expect(artistHueName(245)).toBe('blues')
    expect(artistHueName(330)).toBe('magentas')
  })
})

describe('analyzeHarmony on built palettes', () => {
  it('finds monochromatic', () => {
    const r = analyzeHarmony(atAngles([238, 0.5], [244, 0.3], [250, 0.2]))
    expect(r.scheme).toBe('monochromatic')
    expect(r.reason).toContain('blues')
  })

  it('finds analogous', () => {
    expect(analyzeHarmony(atAngles([20, 0.4], [55, 0.35], [85, 0.25])).scheme).toBe('analogous')
  })

  it('finds complementary', () => {
    const r = analyzeHarmony(atAngles([60, 0.5], [70, 0.2], [240, 0.3]))
    expect(r.scheme).toBe('complementary')
    expect(r.sectors).toHaveLength(2)
    expect(hueDistance(r.sectors[0][0], r.sectors[1][0])).toBe(180)
  })

  it('finds split-complementary', () => {
    const r = analyzeHarmony(atAngles([120, 0.5], [270, 0.25], [330, 0.25]))
    expect(r.scheme).toBe('split-complementary')
    expect(r.reason).toMatch(/Yellows are set against/)
  })

  it('finds triadic', () => {
    expect(analyzeHarmony(atAngles([0, 0.34], [120, 0.33], [240, 0.33])).scheme).toBe('triadic')
  })

  it('says so when no scheme fits', () => {
    const r = analyzeHarmony(atAngles([0, 0.4], [100, 0.3], [160, 0.3]))
    expect(r.scheme).toBe('none')
    expect(r.title).toBe('No clear scheme')
    expect(r.sectors).toEqual([])
  })

  it('calls out an accent outside the scheme', () => {
    const r = analyzeHarmony(atAngles([20, 0.45], [50, 0.45], [240, 0.1]))
    expect(r.scheme).toBe('analogous')
    expect(r.reason).toContain('accent of blues (10%)')
  })

  it('prefers the simplest scheme that fits', () => {
    // Two neighboring hues a step apart: analogous, not one hue family.
    expect(analyzeHarmony(atAngles([100, 0.5], [130, 0.5])).scheme).toBe('analogous')
  })
})

describe('analyzeHarmony on real colors', () => {
  it('reads the primaries as triadic', () => {
    expect(analyzeHarmony(fromHex(['#FF0000', 0.34], ['#FFFF00', 0.33], ['#0000FF', 0.33])).scheme).toBe('triadic')
  })

  it('reads orange against blue as complementary', () => {
    expect(analyzeHarmony(fromHex(['#F08A24', 0.6], ['#2456F0', 0.4])).scheme).toBe('complementary')
  })

  it("reads the Velimer palette's reds and greens as complementary, setting neutrals aside", () => {
    const r = analyzeHarmony(
      fromHex(
        ['#958D84', 0.238],
        ['#BC4D4E', 0.178],
        ['#A6C296', 0.156],
        ['#ECECEA', 0.15],
        ['#535049', 0.096],
        ['#A04347', 0.083],
        ['#3E352E', 0.067],
        ['#7C383B', 0.031],
      ),
    )
    expect(r.scheme).toBe('complementary')
    // Reds cover more of the image than greens, so they lead.
    expect(r.reason).toMatch(/^Reds are set against their opposites, yellow-greens\./)
    expect(r.reason).toContain('Neutrals')
    expect(r.neutralShare).toBeCloseTo(0.551, 2)
  })

  it('reads an all-gray palette as neutral', () => {
    const r = analyzeHarmony(fromHex(['#111111', 0.5], ['#808080', 0.3], ['#F0F0F0', 0.2]))
    expect(r.scheme).toBe('neutral')
    expect(r.points.every((p) => p.angle === null)).toBe(true)
  })

  it('handles an empty palette', () => {
    expect(analyzeHarmony([]).scheme).toBe('neutral')
  })
})

describe('harmony suggestions', () => {
  const lch = (hex: string) => oklabToOklch(rgbToOklab(...hexToRgb(hex)))

  it('fromArtistHue undoes toArtistHue all the way round', () => {
    for (let a = 0; a < 360; a += 7.5) expect(toArtistHue(fromArtistHue(a))).toBeCloseTo(a, 6)
  })

  it('builds each scheme around the biggest colored area', () => {
    const colors = [
      { oklch: lch('#777777'), share: 0.5 },
      { oklch: lch('#3355CC'), share: 0.3 },
      { oklch: lch('#CC3333'), share: 0.2 },
    ]
    const s = suggestHarmonies(colors)!
    expect(s.base).toBe(1)
    const complement = s.suggestions.find((x) => x.id === 'complementary')!.colors[0]
    expect(hueDistance(complement.angle, s.baseAngle)).toBeCloseTo(180, 6)
    // The HEX really sits at that angle on the artist's wheel, in the lead color's lightness.
    const got = lch(complement.hex)
    expect(hueDistance(toArtistHue(got.h), complement.angle)).toBeLessThan(4)
    expect(Math.abs(got.l - colors[1].oklch.l)).toBeLessThan(0.02)
    expect(s.suggestions.map((x) => x.colors.length)).toEqual([1, 2, 2, 2])
  })

  it('gives nothing for an all-gray palette', () => {
    expect(suggestHarmonies([{ oklch: lch('#777777'), share: 1 }])).toBeNull()
  })
})
