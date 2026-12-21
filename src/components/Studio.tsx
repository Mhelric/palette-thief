import { useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../app/useCopy.ts'
import { useLibrary } from '../app/useLibrary.ts'
import { useShortcuts } from '../app/useShortcuts.ts'
import { MAX_UI_COLORS, MIN_UI_COLORS, type Studio as StudioApi } from '../app/useStudio.ts'
import { useStudy } from '../app/useStudy.ts'
import { REGION } from '../engine/study.ts'
import { simulatePixels, type VisionType } from '../engine/vision.ts'
import { paletteNameFrom } from '../export/formats.ts'
import { shortName } from '../lib/format.ts'
import { addPalette, libraryStore, newPalette, sameColors } from '../lib/library.ts'
import { VISION_TYPES } from '../lib/visionTypes.ts'
import { renderTemperature, renderValues } from '../lib/studyRender.ts'
import { Button } from './Button.tsx'
import { Canvas, PalettePins } from './Canvas.tsx'
import { ExportDialog } from './ExportDialog.tsx'
import { ShortcutsDialog } from './ShortcutsDialog.tsx'
import { CloseIcon, DownloadIcon, ImageIcon, LibraryIcon } from './icons.tsx'
import { PalettePanel } from './PalettePanel.tsx'
import { SplitOverlay } from './SplitOverlay.tsx'
import { Tabs, type TabItem } from './Tabs.tsx'
import { TemperaturePanel, type TemperatureFocus } from './TemperaturePanel.tsx'
import { ThemeButton } from './ThemeButton.tsx'
import { ValuesPanel, type BandSetting } from './ValuesPanel.tsx'
import { VisionPanel } from './VisionPanel.tsx'

type View = 'palette' | 'values' | 'temperature' | 'vision'

const VIEWS: TabItem<View>[] = [
  { id: 'palette', label: 'Palette' },
  { id: 'values', label: 'Values' },
  { id: 'temperature', label: 'Temperature' },
  { id: 'vision', label: 'Vision' },
]

const HINTS: Record<View, string> = {
  palette: 'Hover a swatch to find it in the image. Click a swatch or pin to copy its HEX.',
  values: 'Drag across the image to compare the original with its values. Squint test, without the squinting.',
  temperature: 'Drag across the image to compare. Only the chosen temperature stays in color.',
  vision: 'Drag across the image to compare normal vision with the chosen kind of color blindness.',
}

/**
 * The Studio: artwork on the left, inspector on the right, with tabs for the
 * Palette, Values and Temperature views. Below the "wide" breakpoint the
 * inspector becomes a bottom sheet under the artwork, and only the sheet
 * scrolls, so the page itself never does.
 */
export function Studio({ studio, onLibrary }: { studio: StudioApi; onLibrary: () => void }) {
  const { state, openFile, close, setOptions, dismissError } = studio
  const image = state.image!
  const [view, setView] = useState<View>('palette')
  const [active, setActive] = useState<number | null>(null)
  const [bands, setBands] = useState<BandSetting>(3)
  const [focus, setFocus] = useState<TemperatureFocus>(REGION.WARM)
  const [vision, setVision] = useState<VisionType>('deutan')
  const [split, setSplit] = useState({ values: 50, temperature: 50, vision: 50 })
  const { copied, copy } = useCopy()
  const input = useRef<HTMLInputElement>(null)
  const swatches = state.result?.swatches ?? null
  const [exporting, setExporting] = useState(false)
  const [helping, setHelping] = useState(false)
  // The toast keeps its last text while it fades out.
  const [toastText, setToastText] = useState('')
  const copyWithToast = async (text: string, key: string, label: string) => {
    if (await copy(text, key)) setToastText(label)
  }
  const library = useLibrary()
  const saved = !!swatches && library.some((p) => sameColors(p.colors, swatches))
  const [saveToast, setSaveToast] = useState(0)
  const save = () => {
    if (!swatches) return
    const ok = libraryStore.set((list) => addPalette(list, newPalette(paletteNameFrom(image.name), swatches)))
    setToastText(ok ? 'Saved to your library' : "Couldn't save: this browser is blocking storage")
    setSaveToast(Date.now())
  }
  useEffect(() => {
    if (!saveToast) return
    const t = setTimeout(() => setSaveToast(0), 1600)
    return () => clearTimeout(t)
  }, [saveToast])

  useShortcuts((action) => {
    switch (action) {
      case 'view-palette':
        return setView('palette')
      case 'view-values':
        return setView('values')
      case 'view-temperature':
        return setView('temperature')
      case 'view-vision':
        return setView('vision')
      case 'save':
        return save()
      case 'library':
        return onLibrary()
      case 'open':
        return input.current?.click()
      case 'export':
        return swatches && setExporting(true)
      case 'help':
        return setHelping(true)
      case 'background':
        return setOptions({ ignoreBackground: !state.options.ignoreBackground })
      case 'fewer':
      case 'more': {
        const colors = Math.min(MAX_UI_COLORS, Math.max(MIN_UI_COLORS, state.options.colors + (action === 'more' ? 1 : -1)))
        return colors !== state.options.colors && setOptions({ colors })
      }
      case 'copy': {
        // A focused row wins over one the mouse happens to rest on.
        const rows = Array.from(document.querySelectorAll('aside button[data-row]'))
        const focused = rows.indexOf(document.activeElement as Element)
        const swatch = swatches?.[focused >= 0 ? focused : (active ?? 0)]
        return swatch && void copyWithToast(swatch.hex, swatch.hex, `Copied ${swatch.hex}`)
      }
      case 'copy-all':
        return swatches && void copyWithToast(swatches.map((s) => s.hex).join('\n'), '__all__', `Copied ${swatches.length} HEX codes`)
    }
  })

  const studyView = view !== 'palette'
  const { study, loading, error: studyError } = useStudy(image.opened.id, state.options.ignoreBackground, studyView || exporting)

  const valueRender = useMemo(
    () => (study && view === 'values' ? renderValues(study.lightness, study.regions, bands || null) : null),
    [study, view, bands],
  )
  const temperatureRgba = useMemo(
    () => (study && view === 'temperature' ? renderTemperature(study.pixels, study.lightness, study.regions, focus) : null),
    [study, view, focus],
  )
  const visionRgba = useMemo(() => (study && view === 'vision' ? simulatePixels(vision, study.pixels) : null), [study, view, vision])

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {/* On phones the tabs wrap onto a second header row. */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-[clamp(8px,1.5vw,20px)] gap-y-1.5 border-b border-line bg-surface px-[clamp(12px,2vw,20px)] py-1.5 sm:h-12 sm:flex-nowrap sm:py-0">
        <button
          type="button"
          onClick={close}
          className="font-display text-[21px] leading-6 whitespace-nowrap"
          aria-label="Palette Thief, back to start"
        >
          Palette Thief
        </button>
        <span className="hidden h-5 w-px bg-line lg:block" aria-hidden="true" />
        <span className="hidden min-w-0 truncate text-text-dim lg:block" title={image.name}>
          {state.opening ? `Opening ${state.openingName}…` : shortName(image.name, 28)}
        </span>
        <span className="flex-1" />
        <Tabs
          tabs={VIEWS}
          value={view}
          onChange={setView}
          label="Studio views"
          idPrefix="studio"
          className="order-last basis-full sm:order-none sm:basis-auto"
        />
        <span className="hidden flex-1 sm:block" />
        <span className="flex items-center gap-1">
          <Button variant="quiet" onClick={onLibrary} aria-label="Your library" title="Your library (L)">
            <LibraryIcon size={15} />
            <span className="hidden xl:inline">Library</span>
          </Button>
          <ThemeButton />
        </span>
        <Button onClick={() => input.current?.click()} disabled={state.opening} aria-label="Open a new image">
          <ImageIcon size={14} />
          <span className="hidden md:inline">New image</span>
        </Button>
        <Button variant="primary" onClick={() => setExporting(true)} disabled={!swatches} aria-label="Export the palette">
          <DownloadIcon size={14} />
          <span className="hidden md:inline">Export</span>
        </Button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void openFile(file, file.name)
            e.target.value = ''
          }}
        />
      </header>

      <div
        id="studio-panel"
        role="tabpanel"
        aria-labelledby={`studio-tab-${view}`}
        className="flex min-h-0 flex-1 flex-col wide:grid wide:grid-cols-[minmax(0,1fr)_clamp(300px,27vw,400px)]"
      >
        <div className="min-h-[38%] flex-1 wide:min-h-0">
          <Canvas image={image} hint={HINTS[view]}>
            {view === 'palette' && swatches && (
              <PalettePins swatches={swatches} active={active} onActive={setActive} onCopy={(hex) => void copyWithToast(hex, hex, `Copied ${hex}`)} />
            )}
            {view === 'values' && study && valueRender && (
              <SplitOverlay
                rgba={valueRender.rgba}
                width={study.width}
                height={study.height}
                split={split.values}
                onSplit={(values) => setSplit((s) => ({ ...s, values }))}
                label={bands ? 'notan view' : 'value view'}
              />
            )}
            {view === 'temperature' && study && temperatureRgba && (
              <SplitOverlay
                rgba={temperatureRgba}
                width={study.width}
                height={study.height}
                split={split.temperature}
                onSplit={(temperature) => setSplit((s) => ({ ...s, temperature }))}
                label="temperature map"
              />
            )}
            {view === 'vision' && study && visionRgba && (
              <SplitOverlay
                rgba={visionRgba}
                width={study.width}
                height={study.height}
                split={split.vision}
                onSplit={(v) => setSplit((s) => ({ ...s, vision: v }))}
                label={`${VISION_TYPES.find((t) => t.id === vision)!.label.toLowerCase()} view`}
              />
            )}
          </Canvas>
        </div>

        <aside
          aria-label="Inspector"
          className="scroll-quiet relative max-h-[58%] shrink-0 overflow-y-auto rounded-t-sheet border-t border-line bg-surface wide:max-h-none wide:rounded-none wide:border-t-0 wide:border-l"
        >
          {state.error && (
            <p role="alert" className="flex items-start gap-2 border-b border-line p-inset text-danger">
              <span className="flex-1">{state.error}</span>
              <button type="button" onClick={dismissError} aria-label="Dismiss" className="mt-[0.15em] text-text-dim hover:text-text">
                <CloseIcon size={14} />
              </button>
            </p>
          )}
          {/* Each view fades in when its tab is picked. */}
          <div key={view} className="animate-fade">
          {view === 'palette' && (
            <PalettePanel
              result={state.result}
              options={state.options}
              analyzing={state.analyzing}
              active={active}
              copied={copied}
              analysisSize={{ width: image.opened.width, height: image.opened.height }}
              onOptions={setOptions}
              onActive={setActive}
              onCopy={(hex) => void copyWithToast(hex, hex, `Copied ${hex}`)}
              saved={saved}
              onSave={save}
            />
          )}
          {view === 'vision' && (
            <VisionPanel
              swatches={swatches}
              type={vision}
              onType={setVision}
              onCopy={(hex) => void copyWithToast(hex, hex, `Copied ${hex}`)}
              study={study}
              loading={loading}
            />
          )}
          {view === 'values' && (
            <ValuesPanel
              study={study}
              loading={loading}
              error={studyError}
              bands={bands}
              bandShares={valueRender?.bandShares ?? []}
              options={state.options}
              onBands={setBands}
              onOptions={setOptions}
            />
          )}
          {view === 'temperature' && (
            <TemperaturePanel
              study={study}
              loading={loading}
              error={studyError}
              focus={focus}
              options={state.options}
              onFocus={setFocus}
              onOptions={setOptions}
            />
          )}
          </div>
        </aside>
      </div>

      {/* Copy feedback, so keyboard copies (C, Shift+C) are confirmed too. */}
      <p
        role="status"
        data-show={copied !== null || saveToast > 0}
        className="toast pointer-events-none fixed bottom-[clamp(12px,3vh,28px)] left-1/2 z-10 -translate-x-1/2 rounded-control border border-line bg-surface-2 px-3 py-1.5 font-mono shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]"
      >
        {toastText}
      </p>

      <ShortcutsDialog open={helping} onClose={() => setHelping(false)} />

      {swatches && (
        <ExportDialog
          key={image.url}
          open={exporting}
          onClose={() => setExporting(false)}
          image={image}
          swatches={swatches}
          study={study}
        />
      )}
    </div>
  )
}
