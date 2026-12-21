import { useSyncExternalStore } from 'react'
import { libraryStore, type SavedPalette } from '../lib/library.ts'

const empty: SavedPalette[] = []

/** The saved palettes, kept in step across components and open tabs. */
export function useLibrary(): SavedPalette[] {
  return useSyncExternalStore(libraryStore.subscribe, libraryStore.get, () => empty)
}
