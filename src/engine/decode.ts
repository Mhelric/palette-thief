/**
 * Image decoding and downscaling, off the main thread.
 * Needs createImageBitmap and OffscreenCanvas, so it only runs in a browser
 * (inside the worker); the pixel math it feeds is tested separately.
 */

/** Long side of the copy that analysis runs on. Detail mode uses 1024. */
export const DEFAULT_ANALYSIS_SIZE = 512

export interface DecodedPixels {
  pixels: Uint8ClampedArray
  width: number
  height: number
  /** Size of the original image, before downscaling. */
  sourceWidth: number
  sourceHeight: number
}

/** Width and height that fit inside maxSize on the long side, never upscaling. */
export function fitSize(width: number, height: number, maxSize: number): { width: number; height: number } {
  const scale = Math.min(1, maxSize / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export async function decodeImage(source: Blob, maxSize = DEFAULT_ANALYSIS_SIZE): Promise<DecodedPixels> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  } catch {
    throw new Error("This file couldn't be opened as an image. Try a JPG, PNG, WebP or AVIF.")
  }
  try {
    const { width, height } = fitSize(bitmap.width, bitmap.height, maxSize)
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('This browser could not create a canvas to read the image.')
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    const { data } = ctx.getImageData(0, 0, width, height)
    return { pixels: data, width, height, sourceWidth: bitmap.width, sourceHeight: bitmap.height }
  } finally {
    bitmap.close()
  }
}
