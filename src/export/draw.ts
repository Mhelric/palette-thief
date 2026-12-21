/**
 * Canvas renderings for export: the palette strip PNG and the 1080×1350 share
 * card. Browser-only (canvas and fonts); layout math lives in pure helpers.
 */

import { hexToRgb } from '../engine/color.ts'

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
const CARD_IMAGE_HEIGHT = 900
const CARD_STRIP_HEIGHT = 180

const BG = '#161616'
const TEXT = '#ededed'
const TEXT_DIM = '#9b9b9b'
const TEXT_FAINT = '#6b6b6b'

const SERIF = '"Instrument Serif", Georgia, serif'
const SANS = '"Inter Variable", system-ui, sans-serif'
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace'

export interface CardColor {
  hex: string
  share: number
}

/** Dark text on light colors, light text on dark ones, by perceived lightness. */
export function labelColorFor(hex: string): string {
  // Whichever of near-black and white has the higher WCAG contrast on this color.
  const luminance = (rgb: [number, number, number]) => {
    const [r, g, b] = rgb.map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const y = luminance(hexToRgb(hex))
  const dark = luminance([0x11, 0x11, 0x11])
  return (y + 0.05) / (dark + 0.05) >= 1.05 / (y + 0.05) ? '#111111' : '#ffffff'
}

/** Waits for the app's fonts so canvas text never falls back mid-render. */
export async function loadCardFonts(): Promise<void> {
  if (!('fonts' in document)) return
  await Promise.all([
    document.fonts.load(`84px ${SERIF}`),
    document.fonts.load(`italic 22px ${SERIF}`),
    document.fonts.load(`400 26px ${SANS}`),
    document.fonts.load(`500 22px ${MONO}`),
  ]).catch(() => undefined)
}

/** Source rectangle that covers a box, cropping evenly left/right and with a top bias up/down (faces sit high). */
export function coverCrop(srcW: number, srcH: number, boxW: number, boxH: number, topBias = 0.3) {
  const scale = Math.max(boxW / srcW, boxH / srcH)
  const w = boxW / scale
  const h = boxH / scale
  return { sx: (srcW - w) / 2, sy: (srcH - h) * topBias, sw: w, sh: h }
}

/** Widths for chips proportional to share, each at least minWidth, summing exactly to total. */
export function chipWidths(shares: number[], total: number, minWidth: number): number[] {
  const n = shares.length
  if (n === 0) return []
  const floor = Math.min(minWidth, total / n)
  const sum = shares.reduce((a, b) => a + b, 0) || 1
  const free = total - floor * n
  const raw = shares.map((s) => floor + (s / sum) * free)
  // Round while keeping the sum exact.
  const out: number[] = []
  let acc = 0
  let accRaw = 0
  for (const w of raw) {
    accRaw += w
    const next = Math.round(accRaw)
    out.push(next - acc)
    acc = next
  }
  return out
}

/** Shrinks the font, then adds an ellipsis, until text fits maxWidth. */
function fitText(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, minSize: number, maxWidth: number) {
  let s = size
  ctx.font = font(s)
  while (ctx.measureText(text).width > maxWidth && s > minSize) {
    s -= 2
    ctx.font = font(s)
  }
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxWidth) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

/** Equal-width chips with HEX labels underneath: a clean reference strip. */
export function drawPaletteStrip(colors: { hex: string }[]): HTMLCanvasElement {
  const chipW = 200
  const chipH = 260
  const labelH = 72
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, colors.length) * chipW
  canvas.height = chipH + labelH
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.font = `500 26px ${MONO}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  colors.forEach((c, i) => {
    ctx.fillStyle = c.hex
    ctx.fillRect(i * chipW, 0, chipW, chipH)
    ctx.fillStyle = TEXT
    ctx.fillText(c.hex, i * chipW + chipW / 2, chipH + labelH / 2)
  })
  return canvas
}

export interface ShareCardData {
  image: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number; width: number; height: number }
  colors: CardColor[]
  title: string
  credit: string
  /** [label, value] rows, e.g. ["Harmony", "Complementary"]. */
  stats: [string, string][]
  /** Crop to fill the top of the card, or show the whole image. */
  fit: 'crop' | 'whole'
}

export function drawShareCard(canvas: HTMLCanvasElement, data: ShareCardData): void {
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  // Artwork.
  const srcW = data.image.naturalWidth || data.image.width
  const srcH = data.image.naturalHeight || data.image.height
  if (data.fit === 'crop') {
    const { sx, sy, sw, sh } = coverCrop(srcW, srcH, CARD_WIDTH, CARD_IMAGE_HEIGHT)
    ctx.drawImage(data.image, sx, sy, sw, sh, 0, 0, CARD_WIDTH, CARD_IMAGE_HEIGHT)
  } else {
    const pad = 40
    const scale = Math.min((CARD_WIDTH - pad * 2) / srcW, (CARD_IMAGE_HEIGHT - pad * 2) / srcH)
    const w = srcW * scale
    const h = srcH * scale
    ctx.drawImage(data.image, (CARD_WIDTH - w) / 2, (CARD_IMAGE_HEIGHT - h) / 2, w, h)
  }

  // Palette strip, widths by share, HEX on chips wide enough to hold it.
  const widths = chipWidths(data.colors.map((c) => c.share), CARD_WIDTH, 24)
  let x = 0
  ctx.font = `500 22px ${MONO}`
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  data.colors.forEach((c, i) => {
    const w = widths[i]
    ctx.fillStyle = c.hex
    ctx.fillRect(x, CARD_IMAGE_HEIGHT, w, CARD_STRIP_HEIGHT)
    if (w >= 128) {
      ctx.fillStyle = labelColorFor(c.hex)
      ctx.fillText(c.hex, x + 14, CARD_IMAGE_HEIGHT + CARD_STRIP_HEIGHT - 18)
    }
    x += w
  })

  // Footer: title and credit on the left, stats on the right.
  const top = CARD_IMAGE_HEIGHT + CARD_STRIP_HEIGHT
  const left = 56
  const statsX = 470
  const valueX = 640
  const right = CARD_WIDTH - 56
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = TEXT
  const title = fitText(ctx, data.title || 'Untitled', (s) => `${s}px ${SERIF}`, 84, 48, statsX - left - 32)
  ctx.fillText(title, left, top + 116)
  ctx.fillStyle = TEXT_DIM
  if (data.credit) {
    ctx.fillText(fitText(ctx, data.credit, (s) => `400 ${s}px ${SANS}`, 26, 20, statsX - left - 32), left, top + 168)
  }

  data.stats.slice(0, 3).forEach(([label, value], i) => {
    const y = top + 86 + i * 40
    ctx.font = `400 24px ${SANS}`
    ctx.fillStyle = TEXT_FAINT
    ctx.fillText(label, statsX, y)
    ctx.fillStyle = TEXT
    ctx.fillText(fitText(ctx, value, (s) => `400 ${s}px ${SANS}`, 24, 18, right - valueX), valueX, y)
  })

  ctx.font = `italic 22px ${SERIF}`
  ctx.fillStyle = TEXT_FAINT
  ctx.textAlign = 'right'
  ctx.fillText('made with Palette Thief', right, CARD_HEIGHT - 36)
  ctx.textAlign = 'left'
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the image.'))), 'image/png'),
  )
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
