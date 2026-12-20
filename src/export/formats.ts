/**
 * Palette file formats. Pure: colors in, bytes or text out, so every format is
 * unit-tested by parsing what it writes.
 *
 * - Procreate .swatches: a ZIP holding Swatches.json (HSB, 0–1).
 * - Adobe Swatch Exchange .ase: big-endian binary (Photoshop, Illustrator,
 *   Clip Studio Paint, Affinity).
 * - GIMP palette .gpl: plain text (GIMP, Krita, Aseprite, Inkscape).
 * - CSS custom properties and a Tailwind v4 @theme block.
 */

import { hexToRgb } from '../engine/color.ts'
import { zipStore } from './zip.ts'

export interface ExportColor {
  hex: string
}

/** Procreate palettes hold at most 30 colors. */
export const PROCREATE_MAX = 30

/** "Velimer — commission!" -> "velimer-commission". Never empty. */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
  return slug || 'palette'
}

/** Image file name to a readable palette name: "velimer_commission-v2.png" -> "velimer commission v2". */
export function paletteNameFrom(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  return base || 'Palette'
}

/** sRGB 0–255 to HSB (hue, saturation, brightness), each 0–1. */
export function rgbToHsb(r: number, g: number, b: number): { hue: number; saturation: number; brightness: number } {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let hue = 0
  if (d > 0) {
    if (max === rn) hue = ((gn - bn) / d) % 6
    else if (max === gn) hue = (bn - rn) / d + 2
    else hue = (rn - gn) / d + 4
    hue /= 6
    if (hue < 0) hue += 1
  }
  return { hue, saturation: max === 0 ? 0 : d / max, brightness: max }
}

export function toProcreate(name: string, colors: ExportColor[]): Uint8Array {
  const swatches = colors.slice(0, PROCREATE_MAX).map((c) => ({
    ...rgbToHsb(...hexToRgb(c.hex)),
    alpha: 1,
    colorSpace: 0, // sRGB
  }))
  const json = JSON.stringify([{ name, swatches }])
  return zipStore([{ name: 'Swatches.json', data: new TextEncoder().encode(json) }])
}

/** Adobe Swatch Exchange 1.0: one group named after the palette, one RGB entry per color. */
export function toAse(name: string, colors: ExportColor[]): Uint8Array {
  const parts: number[] = []
  const u16 = (n: number) => parts.push((n >> 8) & 0xff, n & 0xff)
  const u32 = (n: number) => parts.push((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)
  const f32 = (n: number) => {
    const b = new DataView(new ArrayBuffer(4))
    b.setFloat32(0, n)
    parts.push(b.getUint8(0), b.getUint8(1), b.getUint8(2), b.getUint8(3))
  }
  // Names are UTF-16BE with a terminating null, preceded by their length in code units (null included).
  const utf16Name = (text: string) => {
    const units = Array.from({ length: text.length }, (_, i) => text.charCodeAt(i))
    const out: number[] = []
    out.push(((units.length + 1) >> 8) & 0xff, (units.length + 1) & 0xff)
    for (const u of units) out.push((u >> 8) & 0xff, u & 0xff)
    out.push(0, 0)
    return out
  }
  const block = (type: number, body: number[]) => {
    u16(type)
    u32(body.length)
    parts.push(...body)
  }

  parts.push(0x41, 0x53, 0x45, 0x46) // "ASEF"
  u16(1)
  u16(0)
  u32(colors.length + 2)

  block(0xc001, utf16Name(name))
  for (const c of colors) {
    const [r, g, b] = hexToRgb(c.hex)
    const body = utf16Name(c.hex)
    body.push(0x52, 0x47, 0x42, 0x20) // "RGB "
    const start = parts.length
    f32(r / 255)
    f32(g / 255)
    f32(b / 255)
    body.push(...parts.splice(start))
    body.push(0, 2) // color type: normal
    block(0x0001, body)
  }
  block(0xc002, [])
  return Uint8Array.from(parts)
}

export function toGpl(name: string, colors: ExportColor[]): string {
  const safe = name.replace(/[\r\n]+/g, ' ')
  const rows = colors.map((c) => {
    const [r, g, b] = hexToRgb(c.hex)
    return `${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${c.hex}`
  })
  return ['GIMP Palette', `Name: ${safe}`, `Columns: ${Math.min(colors.length, 16)}`, '#', ...rows, ''].join('\n')
}

export function toCss(name: string, colors: ExportColor[]): string {
  const slug = slugify(name)
  const rows = colors.map((c, i) => `  --${slug}-${i + 1}: ${c.hex.toLowerCase()};`)
  return [`/* ${name.replace(/\*\//g, '')} — made with Palette Thief */`, ':root {', ...rows, '}', ''].join('\n')
}

/** Tailwind CSS v4 theme: gives bg-<slug>-1, text-<slug>-2 and so on. */
export function toTailwind(name: string, colors: ExportColor[]): string {
  const slug = slugify(name)
  const rows = colors.map((c, i) => `  --color-${slug}-${i + 1}: ${c.hex.toLowerCase()};`)
  return [
    `/* ${name.replace(/\*\//g, '')} — made with Palette Thief. Tailwind CSS v4: add to your main CSS file. */`,
    '@theme {',
    ...rows,
    '}',
    '',
  ].join('\n')
}
