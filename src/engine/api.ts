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

import { transfer } from 'comlink'
import { decodeImage, DEFAULT_ANALYSIS_SIZE, type DecodedPixels } from './decode.ts'
import { extractPalette, type PaletteOptions, type PaletteResult } from './palette.ts'
import { studyPixels, type StudyOptions, type StudyResult } from './study.ts'

export const ENGINE_VERSION = '0.3.0'

/** Long side of the copy used for the Values and Temperature views (sharper than analysis). */
export const STUDY_SIZE = 1200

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

interface OpenImage {
  source: Blob
  analysis: DecodedPixels
  /** Larger copy for the study views, decoded the first time it is needed. */
  study?: Promise<DecodedPixels>
}

const openImages = new Map<number, OpenImage>()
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
  openImages.set(id, { source, analysis: decoded })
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
  const { analysis } = getOpen(id)
  const t0 = performance.now()
  const result = extractPalette(analysis.pixels, analysis.width, analysis.height, options)
  return { ...result, paletteMs: performance.now() - t0 }
}

export interface StudyRun extends StudyResult {
  studyMs: number
}

/**
 * Value and temperature maps for an image opened earlier. The per-pixel
 * arrays are transferred, not copied, to the main thread.
 */
export async function studyFor(id: number, options: StudyOptions = {}): Promise<StudyRun> {
  const image = getOpen(id)
  const t0 = performance.now()
  image.study ??= decodeImage(image.source, STUDY_SIZE)
  const copy = await image.study
  // The result's arrays are handed over to the main thread, so study a copy.
  const result = studyPixels(copy.pixels.slice(), copy.width, copy.height, options)
  const run: StudyRun = { ...result, studyMs: performance.now() - t0 }
  return transfer(run, [run.pixels.buffer, run.lightness.buffer, run.regions.buffer] as Transferable[])
}

function getOpen(id: number): OpenImage {
  const image = openImages.get(id)
  if (!image) throw new Error('That image is no longer open. Please load it again.')
  return image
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
  studyFor,
  closeImage,
  analyzeImage,
}

export type EngineApi = typeof engineApi
