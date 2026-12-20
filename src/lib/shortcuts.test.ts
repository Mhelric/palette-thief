import { describe, expect, it } from 'vitest'
import { actionFor, SHORTCUTS, type KeyLike } from './shortcuts.ts'

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
})

describe('keyboard shortcuts', () => {
  it('maps single keys to actions', () => {
    expect(actionFor(key('1'))).toBe('view-palette')
    expect(actionFor(key('3'))).toBe('view-temperature')
    expect(actionFor(key('e'))).toBe('export')
    expect(actionFor(key('E'))).toBe('export') // Caps Lock
    expect(actionFor(key('['))).toBe('fewer')
    expect(actionFor(key('='))).toBe('more')
    expect(actionFor(key('?', { shiftKey: true }))).toBe('help')
  })

  it('tells copy from copy-all by Shift, not by case alone', () => {
    expect(actionFor(key('c'))).toBe('copy')
    expect(actionFor(key('C', { shiftKey: true }))).toBe('copy-all')
    expect(actionFor(key('C'))).toBe('copy')
  })

  it('leaves modifier combinations to the browser', () => {
    expect(actionFor(key('c', { ctrlKey: true }))).toBeNull()
    expect(actionFor(key('c', { metaKey: true }))).toBeNull()
    expect(actionFor(key('o', { altKey: true }))).toBeNull()
    expect(actionFor(key('[', { ctrlKey: true, code: 'BracketLeft' }))).toBeNull()
  })

  it('repeats only the color count while a key is held', () => {
    expect(actionFor(key(']', { repeat: true }))).toBe('more')
    expect(actionFor(key('e', { repeat: true }))).toBeNull()
  })

  it('falls back to the physical key on other layouts', () => {
    // German layout: "[" is AltGr+8, so the bracket key types "ü".
    expect(actionFor(key('ü', { code: 'BracketLeft' }))).toBe('fewer')
    // French layout: the 1 key types "&" without Shift.
    expect(actionFor(key('&', { code: 'Digit1' }))).toBe('view-palette')
    expect(actionFor(key('/', { code: 'Slash', shiftKey: true }))).toBe('help')
    expect(actionFor(key('c', { code: 'KeyC', shiftKey: true }))).toBe('copy-all')
  })

  it('ignores keys it does not know', () => {
    expect(actionFor(key('x'))).toBeNull()
    expect(actionFor(key('Enter'))).toBeNull()
  })

  it('lists every action exactly once in the help sheet', () => {
    const actions = SHORTCUTS.map((s) => s.action)
    expect(new Set(actions).size).toBe(actions.length)
    for (const s of SHORTCUTS) expect(actionFor(key(s.keys.at(-1)!, { shiftKey: s.keys.includes('Shift') || s.keys[0] === '?' }))).toBe(s.action)
  })
})
