/**
 * The palette file formats as the UI offers them, and one way to download
 * any of them. Shared by the Export sheet and the Library.
 */

import { canvasToBlob, downloadBlob, drawPaletteStrip } from './draw.ts'
import { slugify, toAse, toCss, toGpl, toProcreate, toTailwind, type ExportColor } from './formats.ts'

export type FormatId = 'procreate' | 'ase' | 'gpl' | 'css' | 'tailwind' | 'png'

export interface Format {
  id: FormatId
  name: string
  /** Short name for compact buttons. */
  short: string
  ext: string
  note: (slug: string) => string
  /** File name suffix when it differs from .ext, so two .css exports don't collide. */
  suffix?: string
  /** Text formats can also be copied. */
  text?: (name: string, colors: ExportColor[]) => string
}

export const FORMATS: Format[] = [
  { id: 'procreate', name: 'Procreate', short: 'Procreate', ext: 'swatches', note: () => 'Opens straight into Procreate on iPad. Send it with AirDrop or Files.' },
  { id: 'ase', name: 'Adobe Swatch Exchange', short: 'Adobe', ext: 'ase', note: () => 'Photoshop, Illustrator, Clip Studio Paint, Affinity.' },
  { id: 'gpl', name: 'GIMP / Krita palette', short: 'GIMP/Krita', ext: 'gpl', note: () => 'Also works in Aseprite and Inkscape.', text: toGpl },
  { id: 'css', name: 'CSS variables', short: 'CSS', ext: 'css', note: (slug) => `--${slug}-1: #…; and so on, ready to paste.`, text: toCss },
  { id: 'tailwind', name: 'Tailwind theme', short: 'Tailwind', ext: 'css', suffix: '-tailwind.css', note: (slug) => `A Tailwind v4 @theme block: bg-${slug}-1, text-${slug}-2…`, text: toTailwind },
  { id: 'png', name: 'Palette image', short: 'PNG', ext: 'png', note: () => 'A clean strip of chips with HEX labels.' },
]

export const formatById = (id: FormatId) => FORMATS.find((f) => f.id === id)!

export function fileNameFor(id: FormatId, name: string): string {
  const f = formatById(id)
  return `${slugify(name)}${f.suffix ?? `.${f.ext}`}`
}

export async function downloadPalette(id: FormatId, name: string, colors: ExportColor[]): Promise<void> {
  const f = formatById(id)
  const fileName = fileNameFor(id, name)
  if (id === 'procreate') downloadBlob(new Blob([toProcreate(name, colors) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), fileName)
  else if (id === 'ase') downloadBlob(new Blob([toAse(name, colors) as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }), fileName)
  else if (id === 'png') downloadBlob(await canvasToBlob(drawPaletteStrip(colors)), fileName)
  else downloadBlob(new Blob([f.text!(name, colors)], { type: 'text/plain;charset=utf-8' }), fileName)
}
