/**
 * Keyboard shortcuts for the Studio. Single keys, like most art tools, so
 * they're ignored while typing in a field and whenever a modifier is held
 * (Ctrl/Cmd+C, Ctrl+V and friends keep their usual meaning).
 */

export type ShortcutAction =
  | 'view-palette'
  | 'view-values'
  | 'view-temperature'
  | 'view-vision'
  | 'open'
  | 'export'
  | 'background'
  | 'fewer'
  | 'more'
  | 'copy'
  | 'copy-all'
  | 'save'
  | 'library'
  | 'help'

export interface Shortcut {
  action: ShortcutAction
  /** Keys as shown in the help sheet. */
  keys: string[]
  label: string
}

/** What the help sheet lists, in order. Arrow keys and Escape are handled where they apply. */
export const SHORTCUTS: Shortcut[] = [
  { action: 'view-palette', keys: ['1'], label: 'Palette view' },
  { action: 'view-values', keys: ['2'], label: 'Values view' },
  { action: 'view-temperature', keys: ['3'], label: 'Temperature view' },
  { action: 'view-vision', keys: ['4'], label: 'Color-blind check' },
  { action: 'fewer', keys: ['['], label: 'Fewer colors' },
  { action: 'more', keys: [']'], label: 'More colors' },
  { action: 'background', keys: ['B'], label: 'Ignore background on/off' },
  { action: 'copy', keys: ['C'], label: 'Copy the highlighted color' },
  { action: 'copy-all', keys: ['Shift', 'C'], label: 'Copy all HEX codes' },
  { action: 'save', keys: ['S'], label: 'Save the palette to your library' },
  { action: 'library', keys: ['L'], label: 'Open your library' },
  { action: 'export', keys: ['E'], label: 'Export palette' },
  { action: 'open', keys: ['O'], label: 'Open another image' },
  { action: 'help', keys: ['?'], label: 'Show these shortcuts' },
]

/** By the character typed. Also accepts minus/plus for the color count. */
const BY_KEY: Record<string, ShortcutAction> = {
  '1': 'view-palette',
  '2': 'view-values',
  '3': 'view-temperature',
  '4': 'view-vision',
  '[': 'fewer',
  '-': 'fewer',
  ']': 'more',
  '=': 'more',
  '+': 'more',
  b: 'background',
  c: 'copy',
  e: 'export',
  l: 'library',
  o: 'open',
  s: 'save',
  '?': 'help',
}

/**
 * By physical key, for layouts where the character needs AltGr or Shift
 * (German "[", French "1"). Letters stay by character, so they follow the
 * printed key on any layout.
 */
const BY_CODE: Record<string, ShortcutAction> = {
  Digit1: 'view-palette',
  Digit2: 'view-values',
  Digit3: 'view-temperature',
  Digit4: 'view-vision',
  Numpad1: 'view-palette',
  Numpad2: 'view-values',
  Numpad3: 'view-temperature',
  Numpad4: 'view-vision',
  BracketLeft: 'fewer',
  BracketRight: 'more',
  Minus: 'fewer',
  NumpadSubtract: 'fewer',
  Equal: 'more',
  NumpadAdd: 'more',
}

export interface KeyLike {
  key: string
  code?: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  repeat?: boolean
}

export function actionFor(e: KeyLike): ShortcutAction | null {
  if (e.ctrlKey || e.metaKey) return null
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
  let action: ShortcutAction | null = null
  if (key === '?' || (e.code === 'Slash' && e.shiftKey)) action = 'help'
  else if (!e.altKey) action = BY_KEY[key] ?? (e.code ? BY_CODE[e.code] : undefined) ?? null
  if (!action) return null
  // Held keys repeat only for the color count, where that's useful.
  if (e.repeat && action !== 'fewer' && action !== 'more') return null
  // Shift+C copies everything; an uppercase C from Caps Lock alone is still a plain copy.
  if (action === 'copy' && e.shiftKey) return 'copy-all'
  return action
}

/** True when keys should go to the focused element instead (fields, editable text, sliders, radio groups). */
export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false
  if (el.closest('textarea, select, [contenteditable=""], [contenteditable="true"]')) return true
  if (el instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'file', 'color'].includes(el.type)
  }
  return false
}
