import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'palette-thief:theme'
const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f1f1f1' : '#161616')
  for (const l of listeners) l()
}

function saved(): Theme | null {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'light' || t === 'dark' ? t : null
  } catch {
    return null
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Follow the system setting until the person picks a theme themselves.
  const media = matchMedia('(prefers-color-scheme: light)')
  const onSystem = () => {
    if (!saved()) apply(media.matches ? 'light' : 'dark')
  }
  media.addEventListener('change', onSystem)
  return () => {
    listeners.delete(listener)
    media.removeEventListener('change', onSystem)
  }
}

/** Light or dark. The first paint's theme is set by the script in index.html. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current, () => 'dark' as Theme)
  const toggle = () => {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
    apply(next)
  }
  return { theme, toggle }
}
