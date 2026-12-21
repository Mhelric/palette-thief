import { useRef } from 'react'
import { useShortcuts } from '../app/useShortcuts.ts'
import { loadSample, SAMPLES, type Sample } from '../samples.ts'
import { Button } from './Button.tsx'
import { CloseIcon, LibraryIcon } from './icons.tsx'
import { ThemeButton } from './ThemeButton.tsx'

const REPO_URL = 'https://github.com/Mhelric/palette-thief'
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

interface Props {
  onFile: (file: Blob, name: string, credit?: string) => void
  opening: boolean
  openingName: string | null
  error: string | null
  onError: (message: string) => void
  onDismissError: () => void
  onLibrary: () => void
}

export function StartScreen({ onFile, opening, openingName, error, onError, onDismissError, onLibrary }: Props) {
  const input = useRef<HTMLInputElement>(null)
  useShortcuts((action) => {
    if (action === 'open' && !opening) input.current?.click()
    if (action === 'library') onLibrary()
  })

  const openSample = async (sample: Sample) => {
    try {
      onFile(await loadSample(sample), sample.title, sample.credit ?? sample.caption)
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-[clamp(4px,1.5vw,16px)] px-[clamp(12px,2vw,20px)]">
        <span className="font-display text-[21px] leading-6">Palette Thief</span>
        <span className="flex-1" />
        <Button variant="quiet" onClick={onLibrary} aria-label="Your library" title="Your library (L)">
          <LibraryIcon size={15} />
          <span className="hidden sm:inline">Library</span>
        </Button>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="rounded-control px-2 py-1 whitespace-nowrap text-text-dim transition-colors hover:text-text">
          Source code
        </a>
        <ThemeButton />
      </header>

      <main className="scroll-quiet flex min-h-0 flex-1 flex-col overflow-y-auto px-[clamp(12px,1.7vw,24px)] pb-[clamp(12px,1.7vw,24px)]">
        <section
          aria-label="Drop an image anywhere"
          aria-busy={opening}
          className={`flex min-h-full flex-1 flex-col rounded-panel border border-dashed border-line px-gutter py-page transition-opacity ${opening ? 'opacity-60' : ''}`}
        >
          <div className="my-auto grid items-center gap-x-[clamp(24px,5vw,96px)] gap-y-stack wide:grid-cols-[minmax(0,1fr)_minmax(0,auto)]">
            <div className="flex flex-col gap-stack">
              <h1 className="font-display text-hero tracking-[-0.01em]">
                Steal the palette
                <br />
                from any picture.
              </h1>
              <p className="max-w-[31em] text-lede text-text-dim">
                Drop in an illustration, painting or film still. Palette Thief works out its colors and where they
                live, right here on your device. Nothing is uploaded.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button variant="primary" onClick={() => input.current?.click()} disabled={opening}>
                  {opening ? 'Opening…' : 'Choose an image'}
                </Button>
                <span className="hidden items-center gap-1.5 text-text-dim pointer-fine:flex">
                  or drop it anywhere, or paste with
                  <kbd className="rounded-[4px] border border-line bg-surface px-1.5 py-px font-mono text-[0.85em] text-text">
                    {isMac ? '⌘' : 'Ctrl'}
                  </kbd>
                  <kbd className="rounded-[4px] border border-line bg-surface px-1.5 py-px font-mono text-[0.85em] text-text">
                    V
                  </kbd>
                </span>
                <input
                  ref={input}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onFile(file, file.name)
                    e.target.value = ''
                  }}
                />
              </div>
              <div aria-live="polite" className="min-h-[1.45em]">
                {error ? (
                  <p className="flex items-start gap-2 text-danger">
                    <span>{error}</span>
                    <button type="button" onClick={onDismissError} aria-label="Dismiss" className="mt-[0.15em] shrink-0 text-text-dim hover:text-text">
                      <CloseIcon size={14} />
                    </button>
                  </p>
                ) : opening ? (
                  <p className="text-text-dim">Opening {openingName}…</p>
                ) : (
                  <p className="text-text-faint">JPG, PNG, WebP or AVIF. Your image never leaves this device.</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-[calc(var(--spacing-stack)*0.66)]">
              <p>
                <span className="font-medium">Or try a sample</span>
                <span className="text-text-faint"> · drawn by me, Meru</span>
              </p>
              <ul className="stagger grid grid-cols-5 gap-[clamp(6px,1vw,14px)]">
                {SAMPLES.map((s) => (
                  <li key={s.id}>
                    <SampleCard sample={s} disabled={opening} onOpen={() => void openSample(s)} />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <ol className="mt-stack hidden gap-x-[clamp(24px,3vw,48px)] gap-y-2 roomy:flex">
            {[
              ['Drop', 'Any image you are allowed to study.'],
              ['Read', 'Palette, values, temperature, harmony.'],
              ['Take it', 'Procreate, Adobe, Krita, CSS or a share card.'],
            ].map(([title, text], i) => (
              <li key={title} className="flex items-start gap-3">
                <span className="font-display text-[1.9em] leading-none text-text-faint">{i + 1}</span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="text-text-dim">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  )
}

function SampleCard({ sample, onOpen, disabled }: { sample: Sample; onOpen: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      title={`${sample.title}, ${sample.about}`}
      aria-label={`Open the sample ${sample.title}, ${sample.about}`}
      className="lift group @container flex w-full flex-col overflow-hidden rounded-panel border border-line bg-surface text-left hover:border-text-faint disabled:cursor-wait wide:w-[clamp(84px,8.2vw,160px)]"
    >
      <img
        src={sample.thumb}
        alt=""
        width={180}
        height={260}
        decoding="async"
        draggable={false}
        className="h-[clamp(56px,min(14vh,24vw),150px)] w-full object-cover object-top wide:h-[clamp(84px,24vh,260px)]"
      />
      <span className="flex h-[clamp(6px,1.1vh,10px)] w-full" aria-hidden="true">
        {sample.strip.map(([hex, share], i) => (
          <span key={i} style={{ backgroundColor: hex, flexGrow: share, flexBasis: 0 }} />
        ))}
      </span>
      {/* Narrow cards (five across a phone) show just the picture and its colors; the name is in the label. */}
      <span className="flex flex-col px-[clamp(8px,1vw,12px)] py-[clamp(6px,1.2vh,12px)] @max-[84px]:hidden">
        <span className="truncate font-medium">{sample.title}</span>
        <span className="truncate text-text-dim">{sample.caption}</span>
      </span>
    </button>
  )
}
