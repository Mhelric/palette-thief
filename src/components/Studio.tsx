import { useRef, useState } from 'react'
import type { Studio as StudioApi } from '../app/useStudio.ts'
import { useCopy } from '../app/useCopy.ts'
import { shortName } from '../lib/format.ts'
import { Button } from './Button.tsx'
import { Canvas } from './Canvas.tsx'
import { CheckIcon, CloseIcon, CopyIcon, ImageIcon } from './icons.tsx'
import { Inspector } from './Inspector.tsx'

/**
 * The Studio: artwork on the left, palette inspector on the right.
 * Below the "wide" breakpoint the inspector becomes a bottom sheet under the
 * artwork, and only the sheet scrolls, so the page itself never does.
 */
export function Studio({ studio }: { studio: StudioApi }) {
  const { state, openFile, close, setOptions, dismissError } = studio
  const image = state.image!
  const [active, setActive] = useState<number | null>(null)
  const { copied, copy } = useCopy()
  const input = useRef<HTMLInputElement>(null)
  const swatches = state.result?.swatches ?? null
  const allHex = swatches?.map((s) => s.hex).join('\n') ?? ''

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-[clamp(8px,1.5vw,20px)] border-b border-line bg-surface px-[clamp(12px,2vw,20px)]">
        <button
          type="button"
          onClick={close}
          className="font-display text-[21px] leading-6 whitespace-nowrap"
          aria-label="Palette Thief, back to start"
        >
          Palette Thief
        </button>
        <span className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />
        <span className="hidden min-w-0 truncate text-text-dim sm:block" title={image.name}>
          {state.opening ? `Opening ${state.openingName}…` : shortName(image.name)}
        </span>
        <span className="flex-1" />
        <Button onClick={() => void copy(allHex, '__all__')} disabled={!swatches} aria-label="Copy all HEX codes">
          {copied === '__all__' ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          <span className="hidden sm:inline">{copied === '__all__' ? 'Copied' : 'Copy all'}</span>
        </Button>
        <Button variant="primary" onClick={() => input.current?.click()} disabled={state.opening}>
          <ImageIcon size={14} />
          <span className="hidden sm:inline">New image</span>
        </Button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void openFile(file, file.name)
            e.target.value = ''
          }}
        />
      </header>

      <div className="flex min-h-0 flex-1 flex-col wide:grid wide:grid-cols-[minmax(0,1fr)_clamp(300px,27vw,400px)]">
        <div className="min-h-[38%] flex-1 wide:min-h-0">
          <Canvas image={image} swatches={swatches} active={active} onActive={setActive} onCopy={(hex) => void copy(hex)} />
        </div>

        <aside
          aria-label="Palette inspector"
          className="scroll-quiet max-h-[58%] shrink-0 overflow-y-auto rounded-t-sheet border-t border-line bg-surface wide:max-h-none wide:rounded-none wide:border-t-0 wide:border-l"
        >
          {state.error && (
            <p role="alert" className="flex items-start gap-2 border-b border-line p-inset text-danger">
              <span className="flex-1">{state.error}</span>
              <button type="button" onClick={dismissError} aria-label="Dismiss" className="mt-[0.15em] text-text-dim hover:text-text">
                <CloseIcon size={14} />
              </button>
            </p>
          )}
          <Inspector
            result={state.result}
            options={state.options}
            analyzing={state.analyzing}
            active={active}
            copied={copied}
            analysisSize={{ width: image.opened.width, height: image.opened.height }}
            onOptions={setOptions}
            onActive={setActive}
            onCopy={(hex) => void copy(hex)}
          />
        </aside>
      </div>
    </div>
  )
}
