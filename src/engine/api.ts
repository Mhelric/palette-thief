/**
 * The analysis engine's public API.
 *
 * Everything here runs inside a Web Worker (see analyzer.worker.ts), so heavy
 * work never blocks the UI. Pure pieces (palette.ts, kmeans.ts, color.ts) are
 * unit-tested directly; decoding needs a browser and is checked there.
 */

import { decodeImage, DEFAULT_ANALYSIS_SIZE } from './decode.ts'
import { extractPalette, type PaletteOptions, type PaletteResult } from './palette.ts'

export const ENGINE_VERSION = '0.1.0'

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

export interface AnalyzeOptions extends PaletteOptions {
  /** Long side, in pixels, of the copy analysis runs on. Default 512. */
  analysisSize?: number
}

export interface AnalysisResult extends PaletteResult {
  sourceWidth: number
  sourceHeight: number
  timings: { decodeMs: number; paletteMs: number }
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

/** Decodes an image file, downscales it and extracts its palette. */
export async function analyzeImage(source: Blob, options: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const { analysisSize = DEFAULT_ANALYSIS_SIZE, ...paletteOptions } = options
  const t0 = performance.now()
  const decoded = await decodeImage(source, analysisSize)
  const t1 = performance.now()
  const palette = extractPalette(decoded.pixels, decoded.width, decoded.height, paletteOptions)
  const t2 = performance.now()
  return {
    ...palette,
    sourceWidth: decoded.sourceWidth,
    sourceHeight: decoded.sourceHeight,
    timings: { decodeMs: t1 - t0, paletteMs: t2 - t1 },
  }
}

export const engineApi = { ping, capabilities: () => capabilities(), analyzeImage }

export type EngineApi = typeof engineApi
