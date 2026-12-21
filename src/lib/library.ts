/**
 * Saved palettes, kept in this browser's localStorage. Nothing leaves the
 * device. The list logic is pure (tested); the store at the bottom wires it
 * to storage and keeps open tabs in step.
 */

export interface SavedColor {
  hex: string
  share: number
}

export interface SavedPalette {
  id: string
  name: string
  /** Milliseconds since 1970. */
  savedAt: number
  colors: SavedColor[]
}

export const LIBRARY_KEY = 'palette-thief:library:v1'
/** Oldest palettes drop off past this, so storage can't fill up. */
export const LIBRARY_MAX = 200

const HEX = /^#[0-9A-F]{6}$/

/** Reads stored JSON, keeping only well-formed entries. Never throws. */
export function parseLibrary(json: string | null): SavedPalette[] {
  if (!json) return []
  try {
    const data: unknown = JSON.parse(json)
    if (!Array.isArray(data)) return []
    return data.filter((p): p is SavedPalette => {
      if (!p || typeof p !== 'object') return false
      const { id, name, savedAt, colors } = p as SavedPalette
      return (
        typeof id === 'string' &&
        typeof name === 'string' &&
        typeof savedAt === 'number' &&
        Array.isArray(colors) &&
        colors.length > 0 &&
        colors.every((c) => c && typeof c.hex === 'string' && HEX.test(c.hex) && typeof c.share === 'number')
      )
    })
  } catch {
    return []
  }
}

/** Same colors in the same order: saving it again updates the one already there. */
export const sameColors = (a: SavedColor[], b: SavedColor[]) => a.length === b.length && a.every((c, i) => c.hex === b[i].hex)

/** Adds a palette at the top. An identical palette moves up and takes the new name instead of being saved twice. */
export function addPalette(list: SavedPalette[], entry: SavedPalette): SavedPalette[] {
  return [entry, ...list.filter((p) => !sameColors(p.colors, entry.colors))].slice(0, LIBRARY_MAX)
}

export function renamePalette(list: SavedPalette[], id: string, name: string): SavedPalette[] {
  const clean = name.trim().slice(0, 60)
  return clean ? list.map((p) => (p.id === id ? { ...p, name: clean } : p)) : list
}

export function removePalette(list: SavedPalette[], id: string): SavedPalette[] {
  return list.filter((p) => p.id !== id)
}

/** Puts a deleted palette back where it was. */
export function restorePalette(list: SavedPalette[], entry: SavedPalette, index: number): SavedPalette[] {
  const next = list.filter((p) => p.id !== entry.id)
  next.splice(Math.min(index, next.length), 0, entry)
  return next
}

export function newPalette(name: string, colors: SavedColor[], now = Date.now()): SavedPalette {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${now}-${Math.random().toString(36).slice(2)}`
  return { id, name: name.trim().slice(0, 60) || 'Palette', savedAt: now, colors: colors.map(({ hex, share }) => ({ hex, share })) }
}

/* ---- Store: localStorage + subscribers, for useSyncExternalStore. ---- */

let cache: SavedPalette[] | null = null
const listeners = new Set<() => void>()

function read(): SavedPalette[] {
  if (cache) return cache
  try {
    cache = parseLibrary(localStorage.getItem(LIBRARY_KEY))
  } catch {
    cache = []
  }
  return cache
}

export const libraryStore = {
  get: read,
  /** Applies a change; false when the browser refused to store it (private mode, full storage). */
  set(change: (list: SavedPalette[]) => SavedPalette[]): boolean {
    const next = change(read())
    cache = next
    let ok = true
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(next))
    } catch {
      ok = false
    }
    for (const l of listeners) l()
    return ok
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    // Another tab saved or deleted something.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LIBRARY_KEY) return
      cache = null
      listener()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  },
}
