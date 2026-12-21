import { useEffect, useRef, useState } from 'react'
import { useCopy } from '../app/useCopy.ts'
import { useLibrary } from '../app/useLibrary.ts'
import { labelColorFor } from '../export/draw.ts'
import { downloadPalette, FORMATS } from '../export/files.ts'
import { libraryStore, removePalette, renamePalette, restorePalette, type SavedPalette } from '../lib/library.ts'
import { Button } from './Button.tsx'
import { CheckIcon, ChevronIcon, CloseIcon, CopyIcon, TrashIcon } from './icons.tsx'

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/**
 * Saved palettes: open one to copy its colors, rename it, download it in any
 * export format, or delete it (with an undo). Everything stays in this browser.
 */
export function LibraryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useLibrary()
  // undefined: nothing picked since the library opened, so the newest palette shows.
  const [picked, setPicked] = useState<string | null | undefined>(undefined)
  const openId = picked === undefined ? (list[0]?.id ?? null) : picked
  const setOpenId = setPicked
  const [deleted, setDeleted] = useState<{ entry: SavedPalette; index: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    if (!deleted) return
    const t = setTimeout(() => setDeleted(null), 6000)
    return () => clearTimeout(t)
  }, [deleted])

  const remove = (entry: SavedPalette) => {
    setDeleted({ entry, index: list.findIndex((p) => p.id === entry.id) })
    libraryStore.set((l) => removePalette(l, entry.id))
  }

  const undo = () => {
    if (!deleted) return
    libraryStore.set((l) => restorePalette(l, deleted.entry, deleted.index))
    setOpenId(deleted.entry.id)
    setDeleted(null)
  }

  return (
    <dialog
      ref={dialog}
      onClose={() => {
        setPicked(undefined)
        onClose()
      }}
      aria-labelledby="library-title"
      className="sheet m-auto max-h-none w-[min(560px,calc(100vw-16px))] max-w-none overflow-hidden rounded-sheet border border-line bg-surface p-0 text-text"
    >
      <div className="flex max-h-[calc(100dvh-16px)] flex-col">
        <div className="flex items-start justify-between gap-4 px-inset pt-inset pb-[calc(var(--spacing-inset)*0.5)]">
          <div className="min-w-0">
            <h2 id="library-title" className="font-display text-[clamp(20px,3vh,26px)] leading-tight">
              Your library
            </h2>
            <p className="text-text-dim">
              {list.length ? `${list.length} saved ${list.length === 1 ? 'palette' : 'palettes'}, kept` : 'Saved palettes are kept'} in this browser only.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="press rounded-control p-1.5 text-text-dim hover:bg-surface-2 hover:text-text">
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto px-inset pb-inset">
          {list.length === 0 ? (
            <p className="rounded-panel border border-dashed border-line p-inset text-text-dim">
              Open an image and press <span className="font-medium text-text">Save</span> above its palette (or the{' '}
              <kbd className="rounded-[4px] border border-line bg-bg px-1.5 font-mono text-[0.9em]">S</kbd> key) to keep it here.
              Saved palettes can be downloaded again in any format, any time.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map((p) => (
                <LibraryItem
                  key={p.id}
                  palette={p}
                  open={openId === p.id}
                  onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                  onDelete={() => remove(p)}
                  onError={setError}
                />
              ))}
            </ul>
          )}
        </div>

        {error && (
          <p role="alert" className="border-t border-line px-inset py-2 text-danger">
            {error}
          </p>
        )}
        {deleted && (
          <div role="status" className="flex animate-rise items-center justify-between gap-3 border-t border-line px-inset py-2">
            <span className="min-w-0 truncate">Deleted “{deleted.entry.name}”.</span>
            <Button onClick={undo}>Undo</Button>
          </div>
        )}
      </div>
    </dialog>
  )
}

interface ItemProps {
  palette: SavedPalette
  open: boolean
  onToggle: () => void
  onDelete: () => void
  onError: (message: string | null) => void
}

function LibraryItem({ palette, open, onToggle, onDelete, onError }: ItemProps) {
  const { copied, copy } = useCopy()
  const panelId = `library-${palette.id}`

  const commitName = (input: HTMLInputElement) => {
    const name = input.value.trim()
    if (name && name !== palette.name) libraryStore.set((l) => renamePalette(l, palette.id, name))
    else input.value = palette.name
  }

  const download = async (format: (typeof FORMATS)[number]['id']) => {
    onError(null)
    try {
      await downloadPalette(format, palette.name, palette.colors)
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <li className={`rounded-panel border ${open ? 'border-text-faint' : 'border-line'} bg-bg`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="press press-soft flex w-full flex-col gap-2 rounded-panel p-[clamp(8px,1.4vh,12px)] text-left hover:bg-surface-2"
      >
        <span className="flex h-[clamp(20px,3.2vh,28px)] w-full gap-px" aria-hidden="true">
          {palette.colors.map((c, i) => (
            <span key={i} className="min-w-[2px]" style={{ backgroundColor: c.hex, flexGrow: c.share, flexBasis: 0 }} />
          ))}
        </span>
        <span className="flex w-full items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-medium">{palette.name}</span>
          <span className="shrink-0 text-[0.92em] text-text-faint">
            {palette.colors.length} colors · {dateFormat.format(palette.savedAt)}
          </span>
          <ChevronIcon size={14} className={`shrink-0 text-text-dim transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div id={panelId} className="flex animate-fade flex-col gap-[calc(var(--spacing-inset)*0.7)] px-[clamp(8px,1.4vh,12px)] pb-[clamp(8px,1.4vh,12px)]">
          <label className="flex flex-col gap-1">
            <span className="text-[0.92em] text-text-dim">Name</span>
            <input
              key={palette.name}
              defaultValue={palette.name}
              maxLength={60}
              onBlur={(e) => commitName(e.currentTarget)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="rounded-control border border-line bg-surface px-3 py-1.5 outline-none focus-visible:border-text-dim"
            />
          </label>

          <ul className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1" aria-label="Colors">
            {palette.colors.map((c, i) => {
              const isCopied = copied === `${i}`
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => void copy(c.hex, `${i}`)}
                    className="press press-soft flex h-[clamp(36px,6vh,48px)] w-full items-end rounded-[4px] p-1.5 font-mono text-[0.82em]"
                    style={{ backgroundColor: c.hex, color: labelColorFor(c.hex) }}
                  >
                    {isCopied ? 'Copied' : c.hex}
                    <span className="sr-only">{isCopied ? '' : ', click to copy'}</span>
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="flex flex-col gap-1.5">
            <span className="text-[0.92em] text-text-dim">Download as</span>
            <div className="flex flex-wrap gap-1.5">
              {FORMATS.map((f) => (
                <Button key={f.id} onClick={() => void download(f.id)} aria-label={`Download as ${f.name} (.${f.ext})`} title={`${f.name} (.${f.ext})`}>
                  {f.short}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-line pt-2">
            <button
              type="button"
              onClick={() => void copy(palette.colors.map((c) => c.hex).join('\n'), '__all__')}
              className="press flex items-center gap-1.5 rounded-control px-1 py-1 text-text-dim hover:text-text"
            >
              {copied === '__all__' ? <CheckIcon size={14} className="animate-pop" /> : <CopyIcon size={14} />}
              {copied === '__all__' ? 'Copied' : 'Copy all HEX'}
            </button>
            <span className="flex-1" />
            <button type="button" onClick={onDelete} className="press flex items-center gap-1.5 rounded-control px-1 py-1 text-text-dim hover:text-danger">
              <TrashIcon size={14} />
              Delete
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
