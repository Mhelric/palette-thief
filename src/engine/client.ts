import { wrap, type Remote } from 'comlink'
import type { EngineApi } from './api.ts'

let engine: Remote<EngineApi> | null = null

/**
 * The single shared engine worker, created on first use.
 * Every call returns a Promise because it crosses the worker boundary.
 */
export function getEngine(): Remote<EngineApi> {
  if (!engine) {
    const worker = new Worker(new URL('./analyzer.worker.ts', import.meta.url), {
      type: 'module',
      name: 'palette-thief-engine',
    })
    engine = wrap<EngineApi>(worker)
  }
  return engine
}

export interface EngineStatus {
  version: string
  /** Time for the first reply, which includes loading the worker script. */
  startMs: number
  /** Time for one message once the worker is warm. */
  roundTripMs: number
  offscreenCanvas: boolean
  createImageBitmap: boolean
}

/** Starts the worker and checks it answers, for the boot-time health check. */
export async function checkEngine(): Promise<EngineStatus> {
  const api = getEngine()
  let t = performance.now()
  const { version, echo } = await api.ping('hello')
  const startMs = performance.now() - t
  if (echo !== 'hello') throw new Error('Engine answered with the wrong echo')
  t = performance.now()
  await api.ping('again')
  const roundTripMs = performance.now() - t
  const caps = await api.capabilities()
  return { version, startMs, roundTripMs, ...caps }
}
