import { useEffect, useState } from 'react'
import { checkEngine, type EngineStatus } from './engine/client.ts'

type Check = { state: 'loading' } | { state: 'ready'; status: EngineStatus } | { state: 'error'; message: string }

/**
 * Milestone 0 shell: proves the tokens, fonts and the analysis worker work
 * end to end. The real Start screen and Studio arrive in Milestone 2.
 */
export default function App() {
  const [check, setCheck] = useState<Check>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    checkEngine()
      .then((status) => !cancelled && setCheck({ state: 'ready', status }))
      .catch((err: unknown) => !cancelled && setCheck({ state: 'error', message: String(err) }))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-12 items-center gap-6 border-b border-line bg-surface px-5">
        <span className="font-display text-[21px] leading-6">Palette Thief</span>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-6 px-[72px] py-16">
        <h1 className="font-display text-[clamp(48px,6vw,76px)] leading-[1.03] tracking-[-0.01em]">
          Steal the palette
          <br />
          from any picture.
        </h1>
        <p className="max-w-[500px] text-base leading-[25px] text-text-dim">
          Foundation build. The engine, tokens and fonts are wired up; the studio comes next.
        </p>
        <EngineCheck check={check} />
      </main>
    </div>
  )
}

function EngineCheck({ check }: { check: Check }) {
  const rows: [string, string, boolean][] =
    check.state === 'ready'
      ? [
          ['Analysis engine', `v${check.status.version} in a Web Worker`, true],
          ['Worker start', `${check.status.startMs.toFixed(0)} ms`, true],
          ['Message round trip', `${check.status.roundTripMs.toFixed(1)} ms`, true],
          ['OffscreenCanvas', check.status.offscreenCanvas ? 'supported' : 'missing', check.status.offscreenCanvas],
          ['createImageBitmap', check.status.createImageBitmap ? 'supported' : 'missing', check.status.createImageBitmap],
        ]
      : []

  return (
    <section aria-live="polite" className="w-full max-w-[420px] rounded-panel border border-line bg-surface p-4">
      <h2 className="mb-3 text-[13px] font-semibold">System check</h2>
      {check.state === 'loading' && <p className="text-text-dim">Starting the engine…</p>}
      {check.state === 'error' && <p className="text-danger">Engine failed to start: {check.message}</p>}
      {check.state === 'ready' && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
          {rows.map(([label, value, ok]) => (
            <div key={label} className="contents">
              <dt className="text-text-dim">{label}</dt>
              <dd className={`font-mono text-xs ${ok ? 'text-text' : 'text-danger'}`}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
