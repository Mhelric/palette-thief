/**
 * The analysis engine's public API.
 *
 * Everything here runs inside a Web Worker (see analyzer.worker.ts), so heavy
 * work never blocks the UI. The functions are plain and side-effect free, which
 * also lets Vitest call them directly without spinning up a worker.
 *
 * Milestone 0 only proves the plumbing: a round-trip and a capability check.
 * Milestone 1 adds image decoding and k-means++ in OKLab.
 */

export const ENGINE_VERSION = '0.0.1'

export interface PingResult {
  version: string
  /** Echo of the value sent, to prove arguments cross the worker boundary. */
  echo: string
}

export interface EngineCapabilities {
  /** Needed to downscale and read pixels off the main thread. */
  offscreenCanvas: boolean
  /** Needed to decode image files off the main thread. */
  createImageBitmap: boolean
}

export function ping(echo: string): PingResult {
  return { version: ENGINE_VERSION, echo }
}

export function capabilities(scope: object = globalThis): EngineCapabilities {
  return {
    offscreenCanvas: 'OffscreenCanvas' in scope,
    createImageBitmap: 'createImageBitmap' in scope,
  }
}

export const engineApi = { ping, capabilities: () => capabilities() }

export type EngineApi = typeof engineApi
