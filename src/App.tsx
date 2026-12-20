import { useEffect, useState } from 'react'
import type { AnalysisResult } from './engine/api.ts'
import { checkEngine, getEngine, type EngineStatus } from './engine/client.ts'
import { loadSample, SAMPLES } from './samples.ts'

type Async<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'error'; message: string }

const DEMO_SAMPLE = SAMPLES[0]
const DEMO_COLORS = 8

/**
 * Foundation shell: proves the tokens, fonts and the analysis engine work end
 * to end on a real image. The Start screen and Studio arrive in Milestone 2.
 */
export default function App() {
  const [check, setCheck] = useState<Async<EngineStatus>>({ state: 'loading' })
  const [demo, setDemo] = useState<Async<AnalysisResult>>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    const fail = (set: typeof setCheck | typeof setDemo) => (err: unknown) =>
      !cancelled && set({ state: 'error', message: err instanceof Error ? err.message : String(err) })

    checkEngine()
      .then((value) => {
        if (cancelled) return
        setCheck({ state: 'ready', value })
        return loadSample(DEMO_SAMPLE)
          .then((blob) => getEngine().analyzeImage(blob, { colors: DEMO_COLORS }))
          .then((value) => !cancelled && setDemo({ state: 'ready', value }))
          .catch(fail(setDemo))
      })
      .catch(fail(setCheck))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    // The app fills exactly one viewport (dvh tracks mobile browser bars).
    // If a screen is too short even for the fluid sizes, only <main> scrolls.
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-6 border-b border-line bg-surface px-[clamp(16px,2vw,20px)]">
        <span className="font-display text-[21px] leading-6">Palette Thief</span>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-stack overflow-y-auto px-gutter py-block">
        {/* my-auto centers vertically when there is room, but never clips the top when there is not */}
        <div className="my-auto flex flex-col gap-stack">
          <h1 className="font-display text-hero tracking-[-0.01em]">
            Steal the palette
            <br />
            from any picture.
          </h1>
          <p className="max-w-[34em] text-lede text-text-dim">
            Foundation build. The color engine works; the studio comes next.
          </p>
          <SystemCheck check={check} demo={demo} />
        </div>
      </main>
    </div>
  )
}

function SystemCheck({ check, demo }: { check: Async<EngineStatus>; demo: Async<AnalysisResult> }) {
  return (
    <section aria-live="polite" className="w-full max-w-[32em] rounded-panel border border-line bg-surface p-inset">
      <h2 className="mb-row font-semibold">System check</h2>
      {check.state === 'loading' && <p className="text-text-dim">Starting the engine…</p>}
      {check.state === 'error' && <p className="text-danger">Engine failed to start: {check.message}</p>}
      {check.state === 'ready' && <EngineRows status={check.value} />}
      {check.state === 'ready' && <SampleDemo demo={demo} />}
    </section>
  )
}

function EngineRows({ status }: { status: EngineStatus }) {
  const missing = [
    !status.offscreenCanvas && 'OffscreenCanvas',
    !status.createImageBitmap && 'createImageBitmap',
  ].filter(Boolean)
  const rows: [string, string, boolean][] = [
    ['Analysis engine', `v${status.version} in a Web Worker`, true],
    ['Worker start', `${status.startMs.toFixed(0)} ms`, true],
    ['Browser features', missing.length ? `missing ${missing.join(', ')}` : 'all supported', missing.length === 0],
  ]
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-row">
      {rows.map(([label, value, ok]) => (
        <div key={label} className="contents">
          <dt className="text-text-dim">{label}</dt>
          <dd className={`text-right font-mono text-[0.92em] ${ok ? 'text-text' : 'text-danger'}`}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function SampleDemo({ demo }: { demo: Async<AnalysisResult> }) {
  return (
    <div className="mt-[calc(var(--spacing-row)*1.5)] border-t border-line pt-[calc(var(--spacing-row)*1.5)]">
      <div className="flex items-baseline justify-between gap-x-6">
        <span className="text-text-dim">Sample palette</span>
        <span className="font-mono text-[0.92em]">
          {demo.state === 'loading' && 'analyzing…'}
          {demo.state === 'error' && <span className="text-danger">failed</span>}
          {demo.state === 'ready' &&
            `${demo.value.swatches.length} colors in ${(demo.value.timings.decodeMs + demo.value.timings.paletteMs).toFixed(0)} ms`}
        </span>
      </div>
      {demo.state === 'error' && <p className="mt-row text-danger">{demo.message}</p>}
      {demo.state === 'ready' && (
        <>
          <ul
            aria-label={`${DEMO_SAMPLE.title} palette`}
            className="mt-row flex h-[clamp(12px,2.4vh,20px)] gap-px overflow-hidden"
          >
            {demo.value.swatches.map((s) => (
              <li
                key={s.hex}
                title={`${s.hex} · ${(s.share * 100).toFixed(1)}%`}
                aria-label={`${s.hex}, ${(s.share * 100).toFixed(1)} percent`}
                className="min-w-[2px]"
                style={{ backgroundColor: s.hex, flexGrow: s.share, flexBasis: 0 }}
              />
            ))}
          </ul>
          <p className="mt-row text-[0.92em] text-text-faint">
            {DEMO_SAMPLE.title} by Meru
            {demo.value.background.detected &&
              ` · skipped a flat backdrop (${(demo.value.background.share * 100).toFixed(0)}% of the image)`}
          </p>
        </>
      )}
    </div>
  )
}
