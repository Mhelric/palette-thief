import { useEffect, useRef } from 'react'
import { SHORTCUTS } from '../lib/shortcuts.ts'
import { CloseIcon } from './icons.tsx'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** The keyboard shortcuts sheet, opened with "?". A native <dialog>, so Escape closes it. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const extra: [string[], string][] = [
    [['↑', '↓'], 'Move between colors in the list'],
    [[isMac ? '⌘' : 'Ctrl', 'V'], 'Paste an image'],
    [['Esc'], 'Close a window'],
  ]

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="shortcuts-title"
      className="sheet m-auto max-h-[calc(100dvh-16px)] w-[min(420px,calc(100vw-16px))] max-w-none overflow-y-auto rounded-sheet border border-line bg-surface p-inset text-text"
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="shortcuts-title" className="font-display text-[clamp(20px,3vh,26px)] leading-tight">
          Keyboard shortcuts
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="press rounded-control p-1.5 text-text-dim hover:bg-surface-2 hover:text-text">
          <CloseIcon size={16} />
        </button>
      </div>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-[clamp(4px,1vh,8px)]">
        {[...SHORTCUTS.map((s): [string[], string] => [s.keys, s.label]), ...extra].map(([keys, label]) => (
          <div key={label} className="contents">
            <dt className="text-text-dim">{label}</dt>
            <dd className="flex justify-end gap-1">
              {keys.map((k) => (
                <kbd key={k} className="min-w-[1.9em] rounded-[4px] border border-line bg-bg px-1.5 text-center font-mono text-[0.9em] leading-[1.7]">
                  {k}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </dialog>
  )
}
