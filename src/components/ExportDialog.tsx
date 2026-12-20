import { useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../app/useCopy.ts'
import type { LoadedImage } from '../app/useStudio.ts'
import type { StudyRun } from '../engine/api.ts'
import { analyzeHarmony } from '../engine/harmony.ts'
import type { Swatch } from '../engine/palette.ts'
import { canvasToBlob, downloadBlob, drawPaletteStrip, drawShareCard, labelColorFor, loadCardFonts } from '../export/draw.ts'
import { paletteNameFrom, slugify, toAse, toCss, toGpl, toProcreate, toTailwind } from '../export/formats.ts'
import { valueVerdict } from '../lib/verdicts.ts'
import { Button } from './Button.tsx'
import { CheckIcon, CloseIcon, CopyIcon } from './icons.tsx'
import { Segmented } from './Segmented.tsx'

type FormatId = 'procreate' | 'ase' | 'gpl' | 'css' | 'tailwind' | 'png'
type Mode = 'file' | 'card'

interface Format {
  id: FormatId
  name: string
  ext: string
  note: (slug: string) => string
  /** File name suffix when it differs from .ext, so two .css exports don't collide. */
  suffix?: string
  /** Text formats can also be copied. */
  text?: (name: string, colors: { hex: string }[]) => string
}

const FORMATS: Format[] = [
  { id: 'procreate', name: 'Procreate', ext: 'swatches', note: () => 'Opens straight into Procreate on iPad. Send it with AirDrop or Files.' },
  { id: 'ase', name: 'Adobe Swatch Exchange', ext: 'ase', note: () => 'Photoshop, Illustrator, Clip Studio Paint, Affinity.' },
  { id: 'gpl', name: 'GIMP / Krita palette', ext: 'gpl', note: () => 'Also works in Aseprite and Inkscape.', text: toGpl },
  { id: 'css', name: 'CSS variables', ext: 'css', note: (slug) => `--${slug}-1: #…; and so on, ready to paste.`, text: toCss },
  { id: 'tailwind', name: 'Tailwind theme', ext: 'css', suffix: '-tailwind.css', note: (slug) => `A Tailwind v4 @theme block: bg-${slug}-1, text-${slug}-2…`, text: toTailwind },
  { id: 'png', name: 'Palette image', ext: 'png', note: () => 'A clean strip of chips with HEX labels.' },
]

interface Props {
  open: boolean
  onClose: () => void
  image: LoadedImage
  swatches: Swatch[]
  study: StudyRun | null
}

/**
 * Export sheet: palette files for art and design apps, and the share card.
 * A native <dialog>, so focus is trapped and Escape closes it for free.
 */
export function ExportDialog({ open, onClose, image, swatches, study }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<Mode>('file')
  const [format, setFormat] = useState<FormatId>('procreate')
  const [name, setName] = useState(() => paletteNameFrom(image.name))
  const [title, setTitle] = useState(() => paletteNameFrom(image.name))
  const [credit, setCredit] = useState(image.credit ?? '')
  const [fit, setFit] = useState<'crop' | 'whole'>('crop')
  const [error, setError] = useState<string | null>(null)
  const { copied, copy } = useCopy()

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const slug = slugify(name)
  const chosen = FORMATS.find((f) => f.id === format)!
  const fileName = `${slug}${chosen.suffix ?? `.${chosen.ext}`}`
  const allHex = swatches.map((s) => s.hex).join('\n')

  const download = async () => {
    setError(null)
    try {
      const colors = swatches
      if (format === 'procreate') downloadBlob(new Blob([toProcreate(name, colors) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), fileName)
      else if (format === 'ase') downloadBlob(new Blob([toAse(name, colors) as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }), fileName)
      else if (format === 'png') downloadBlob(await canvasToBlob(drawPaletteStrip(colors)), fileName)
      else downloadBlob(new Blob([chosen.text!(name, colors)], { type: 'text/plain;charset=utf-8' }), fileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="export-title"
      className="sheet m-auto max-h-none w-[min(640px,calc(100vw-16px))] max-w-none overflow-hidden rounded-sheet border border-line bg-surface p-0 text-text"
    >
        <div className="flex max-h-[calc(100dvh-16px)] flex-col">
          <div className="flex items-start justify-between gap-4 px-inset pt-inset">
            <div className="min-w-0">
              <h2 id="export-title" className="font-display text-[clamp(20px,3vh,26px)] leading-tight">
                Export palette
              </h2>
              <p className="truncate text-text-dim">
                {swatches.length} colors from {image.name}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="press rounded-control p-1.5 text-text-dim hover:bg-surface-2 hover:text-text">
              <CloseIcon size={16} />
            </button>
          </div>

          <div className="px-inset pt-[calc(var(--spacing-inset)*0.75)]">
            <Segmented
              options={[
                { value: 'file', label: 'Palette file' },
                { value: 'card', label: 'Share card' },
              ]}
              value={mode}
              onChange={setMode}
              label="What to export"
            />
          </div>

          <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto">
            {mode === 'file' ? (
              <div className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)] p-inset">
                <ul className="flex overflow-hidden rounded-control" aria-label="Colors">
                  {swatches.map((s, i) => (
                    <li
                      key={`${s.hex}-${i}`}
                      className="flex h-[clamp(44px,9vh,84px)] min-w-0 flex-1 items-end p-1.5"
                      style={{ backgroundColor: s.hex, color: labelColorFor(s.hex) }}
                    >
                      <span className="hidden truncate font-mono text-[0.78em] sm:block">{s.hex.slice(1)}</span>
                    </li>
                  ))}
                </ul>

                <label className="flex flex-col gap-1.5">
                  <span className="text-text-dim">Palette name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={60}
                    className="rounded-control border border-line bg-bg px-3 py-2 outline-none focus-visible:border-text-dim"
                  />
                </label>

                <fieldset className="flex flex-col gap-1.5">
                  <legend className="mb-1.5 text-text-dim">Format</legend>
                  {FORMATS.map((f) => {
                    const checked = f.id === format
                    return (
                      <label
                        key={f.id}
                        className={`press press-soft flex cursor-pointer items-start gap-3 rounded-control border px-3 py-[clamp(6px,1.2vh,10px)] ${
                          checked ? 'border-text-dim bg-surface-2' : 'border-line hover:bg-surface-2'
                        }`}
                      >
                        <input
                          type="radio"
                          name="export-format"
                          checked={checked}
                          onChange={() => setFormat(f.id)}
                          className="mt-[0.3em] size-3.5 shrink-0 accent-[#ffffff]"
                        />
                        <span className="flex min-w-0 flex-col">
                          <span>
                            <span className="font-medium">{f.name}</span>
                            <span className="ml-2 font-mono text-[0.85em] text-text-faint">.{f.ext}</span>
                          </span>
                          <span className="text-[0.92em] text-text-dim">{f.note(slug)}</span>
                        </span>
                      </label>
                    )
                  })}
                </fieldset>
              </div>
            ) : (
              <ShareCard
                image={image}
                swatches={swatches}
                study={study}
                title={title}
                credit={credit}
                fit={fit}
                onTitle={setTitle}
                onCredit={setCredit}
                onFit={setFit}
                onError={setError}
              />
            )}
          </div>

          {error && <p role="alert" className="px-inset pb-2 text-danger">{error}</p>}

          {mode === 'file' && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line px-inset py-[calc(var(--spacing-inset)*0.75)]">
              <button
                type="button"
                onClick={() => void copy(allHex, '__all__')}
                className="flex items-center gap-1.5 text-text-dim hover:text-text"
              >
                {copied === '__all__' ? <CheckIcon size={14} className="animate-pop" /> : <CopyIcon size={14} />}
                {copied === '__all__' ? 'Copied' : 'Copy all HEX'}
              </button>
              <span className="flex-1" />
              {chosen.text && (
                <Button onClick={() => void copy(chosen.text!(name, swatches), `__${format}__`)}>
                  {copied === `__${format}__` ? <CheckIcon size={14} className="animate-pop" /> : <CopyIcon size={14} />}
                  {copied === `__${format}__` ? 'Copied' : 'Copy'}
                </Button>
              )}
              <Button variant="primary" onClick={() => void download()}>
                Download .{chosen.ext}
              </Button>
            </div>
          )}
        </div>
    </dialog>
  )
}

interface CardProps {
  image: LoadedImage
  swatches: Swatch[]
  study: StudyRun | null
  title: string
  credit: string
  fit: 'crop' | 'whole'
  onTitle: (v: string) => void
  onCredit: (v: string) => void
  onFit: (v: 'crop' | 'whole') => void
  onError: (message: string | null) => void
}

/** Value spread (L, 0–1) in a word or two, matching the Values tab's verdict thresholds. */
function contrastWord(spread: number): string {
  if (spread < 0.3) return 'soft contrast'
  if (spread > 0.7) return 'strong contrast'
  return 'moderate contrast'
}

function ShareCard({ image, swatches, study, title, credit, fit, onTitle, onCredit, onFit, onError }: CardProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    const el = new Image()
    el.src = image.url
    Promise.all([el.decode(), loadCardFonts()])
      .then(() => live && setImg(el))
      .catch(() => live && onError('Could not draw the card from this image.'))
    return () => {
      live = false
    }
  }, [image.url, onError])

  const stats = useMemo((): [string, string][] | null => {
    if (!study) return null
    const harmony = analyzeHarmony(swatches)
    const v = valueVerdict(study.values)
    const t = study.temperature
    const pct = (n: number) => `${Math.round(n * 100)}%`
    return [
      ['Harmony', harmony.title],
      ['Values', `${v.title}, ${contrastWord(study.values.high - study.values.low)}`],
      ['Temperature', `${pct(t.warm.share)} warm · ${pct(t.cool.share)} cool`],
    ]
  }, [study, swatches])

  useEffect(() => {
    if (!img || !stats || !canvas.current) return
    drawShareCard(canvas.current, { image: img, colors: swatches, title, credit, stats, fit })
    setReady(true)
  }, [img, stats, swatches, title, credit, fit])

  const fileName = `${slugify(title)}-palette-card.png`

  const save = async () => {
    if (!canvas.current) return
    setBusy(true)
    try {
      downloadBlob(await canvasToBlob(canvas.current), fileName)
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const share = async () => {
    if (!canvas.current) return
    try {
      const file = new File([await canvasToBlob(canvas.current)], fileName, { type: 'image/png' })
      await navigator.share({ files: [file], title: `${title} palette` })
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) onError('Sharing failed. Try Download instead.')
    }
  }
  const canShare =
    typeof navigator !== 'undefined' &&
    'canShare' in navigator &&
    navigator.canShare({ files: [new File([new Uint8Array(1)], 'x.png', { type: 'image/png' })] })

  return (
    <>
      <div className="grid gap-inset p-inset sm:grid-cols-[auto_minmax(0,1fr)]">
        <div className="relative mx-auto aspect-[4/5] h-[min(44dvh,400px)] overflow-hidden rounded-control bg-bg ring-1 ring-line">
          <canvas ref={canvas} width={1080} height={1350} className="h-full w-full" aria-label={`Share card preview: ${title}`} role="img" />
          {!ready && (
            <p className="absolute inset-0 flex items-center justify-center text-text-dim">Reading values and temperature…</p>
          )}
        </div>
        <div className="flex flex-col gap-[calc(var(--spacing-inset)*0.75)]">
          <label className="flex flex-col gap-1.5">
            <span className="text-text-dim">Title</span>
            <input
              value={title}
              onChange={(e) => onTitle(e.target.value)}
              maxLength={40}
              className="rounded-control border border-line bg-bg px-3 py-2 outline-none focus-visible:border-text-dim"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-text-dim">Credit</span>
            <input
              value={credit}
              onChange={(e) => onCredit(e.target.value)}
              maxLength={60}
              placeholder="The artist's name, or the film and studio"
              className="rounded-control border border-line bg-bg px-3 py-2 outline-none placeholder:text-text-faint focus-visible:border-text-dim"
            />
            <span className="text-[0.85em] text-text-faint">Credit the artist when the image isn't yours.</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={fit === 'whole'} onChange={(e) => onFit(e.target.checked ? 'whole' : 'crop')} className="size-3.5 accent-[#ffffff]" />
            Show the whole image (no crop)
          </label>
          <p className="text-[0.85em] text-text-faint">1080×1350 PNG, the portrait size Instagram uses.</p>
        </div>
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-inset py-[calc(var(--spacing-inset)*0.75)]">
        {canShare && (
          <Button onClick={() => void share()} disabled={!ready}>
            Share…
          </Button>
        )}
        <Button variant="primary" onClick={() => void save()} disabled={!ready || busy}>
          Download card
        </Button>
      </div>
    </>
  )
}
