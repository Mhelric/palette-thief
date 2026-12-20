import { useEffect, useRef } from 'react'
import { actionFor, isTypingTarget, type ShortcutAction } from '../lib/shortcuts.ts'

/**
 * Window-wide single-key shortcuts. Skipped while typing in a field and while
 * a dialog is open (the dialog owns the keyboard then; Escape closes it).
 */
export function useShortcuts(onAction: (action: ShortcutAction) => void, enabled = true) {
  const handler = useRef(onAction)
  useEffect(() => {
    handler.current = onAction
  })

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isTypingTarget(document.activeElement)) return
      if (document.querySelector('dialog[open]')) return
      const action = actionFor(e)
      if (!action) return
      e.preventDefault()
      handler.current(action)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
