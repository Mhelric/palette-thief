import { describe, expect, it } from 'vitest'
import { addPalette, LIBRARY_MAX, newPalette, parseLibrary, removePalette, renamePalette, restorePalette } from './library.ts'

const p = (name: string, hexes: string[], at = 1) => newPalette(name, hexes.map((hex) => ({ hex, share: 1 / hexes.length })), at)

describe('palette library', () => {
  it('survives a round trip through JSON and drops malformed entries', () => {
    const good = p('Deku', ['#317A6A', '#E2C371'])
    const stored = JSON.stringify([good, { id: 'x' }, { ...good, id: 'y', colors: [{ hex: 'red', share: 1 }] }, null])
    expect(parseLibrary(stored)).toEqual([good])
    expect(parseLibrary('not json')).toEqual([])
    expect(parseLibrary('{"a":1}')).toEqual([])
    expect(parseLibrary(null)).toEqual([])
  })

  it('adds new palettes first and never stores the same colors twice', () => {
    const a = p('A', ['#111111', '#222222'])
    const b = p('B', ['#333333'])
    const again = p('A again', ['#111111', '#222222'], 5)
    const list = addPalette(addPalette(addPalette([], a), b), again)
    expect(list.map((x) => x.name)).toEqual(['A again', 'B'])
  })

  it('keeps at most LIBRARY_MAX palettes, dropping the oldest', () => {
    let list = [] as ReturnType<typeof p>[]
    for (let i = 0; i <= LIBRARY_MAX; i++) list = addPalette(list, p(`P${i}`, [`#${i.toString(16).padStart(6, '0').toUpperCase()}`]))
    expect(list).toHaveLength(LIBRARY_MAX)
    expect(list[0].name).toBe(`P${LIBRARY_MAX}`)
    expect(list.some((x) => x.name === 'P0')).toBe(false)
  })

  it('renames, deletes and restores in place', () => {
    const list = [p('A', ['#111111']), p('B', ['#222222']), p('C', ['#333333'])]
    expect(renamePalette(list, list[1].id, '  Night  ')[1].name).toBe('Night')
    expect(renamePalette(list, list[1].id, '   ')[1].name).toBe('B')
    const without = removePalette(list, list[1].id)
    expect(without.map((x) => x.name)).toEqual(['A', 'C'])
    expect(restorePalette(without, list[1], 1).map((x) => x.name)).toEqual(['A', 'B', 'C'])
  })
})
