/**
 * The analysis engine's public API.
 *
 * Everything here runs inside a Web Worker (see analyzer.worker.ts), so heavy
 * work never blocks the UI. Pure pieces (palette.ts, kmeans.ts, color.ts) are
 * unit-tested directly; decoding needs a browser and is checked there.
 *
 * Images are decoded once with openImage() and kept in the worker, so changing
 * the color count or the backdrop setting only re-runs the palette step.
 */

import { decodeImage, DEFAULT_ANALYSIS_SIZE, type DecodedPixels } from './decode.ts'
import { extractPalette, type PaletteOptions, type PaletteResult } from './palette.ts'

export const ENGINE_VERSION = '0.2.0'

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

export interface OpenedImage {
  id: number
  /** Size of the analysis copy. */
  width: number
  height: number
  /** Size of the original file. */
  sourceWidth: number
  sourceHeight: number
  decodeMs: number
}

export interface PaletteRun extends PaletteResult {
  paletteMs: number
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

/** How many decoded images the worker keeps before dropping the oldest. */
const MAX_OPEN_IMAGES = 4

const openImages = new Map<number, DecodedPixels>()
let nextId = 1

export function ping(echo: string): PingResult {
  return { version: ENGINE_VERSION, echo }
}

export function capabilities(scope: object = globalThis): EngineCapabilities {
  return {
    offscreenCanvas: 'OffscreenCanvas' in scope,
    createImageBitmap: 'createImageBitmap' in scope,
  }
}

/** Decodes and downscales an image file and keeps it for palette runs. */
export async function openImage(source: Blob, analysisSize = DEFAULT_ANALYSIS_SIZE): Promise<OpenedImage> {
  const t0 = performance.now()
  const decoded = await decodeImage(source, analysisSize)
  const id = nextId++
  openImages.set(id, decoded)
  while (openImages.size > MAX_OPEN_IMAGES) openImages.delete(openImages.keys().next().value!)
  return {
    id,
    width: decoded.width,
    height: decoded.height,
    sourceWidth: decoded.sourceWidth,
    sourceHeight: decoded.sourceHeight,
    decodeMs: performance.now() - t0,
  }
}

/** Extracts a palette from an image opened earlier. */
export function paletteFor(id: number, options: PaletteOptions = {}): PaletteRun {
  const image = openImages.get(id)
  if (!image) throw new Error('That image is no longer open. Please load it again.')
  const t0 = performance.now()
  const result = extractPalette(image.pixels, image.width, image.height, options)
  return { ...result, paletteMs: performance.now() - t0 }
}

export function closeImage(id: number): void {
  openImages.delete(id)
}

/** One-shot: decode, analyze and forget. Used for sample previews. */
export async function analyzeImage(source: Blob, options: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const { analysisSize = DEFAULT_ANALYSIS_SIZE, ...paletteOptions } = options
  const opened = await openImage(source, analysisSize)
  try {
    const { paletteMs, ...palette } = paletteFor(opened.id, paletteOptions)
    return {
      ...palette,
      sourceWidth: opened.sourceWidth,
      sourceHeight: opened.sourceHeight,
      timings: { decodeMs: opened.decodeMs, paletteMs },
    }
  } finally {
    closeImage(opened.id)
  }
}

export const engineApi = {
  ping,
  capabilities: () => capabilities(),
  openImage,
  paletteFor,
  closeImage,
  analyzeImage,
}

export type EngineApi = typeof engineApi
