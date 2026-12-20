import { describe, expect, it } from 'vitest'
import { hexToRgb } from '../engine/color.ts'
import { paletteNameFrom, PROCREATE_MAX, rgbToHsb, slugify, toAse, toCss, toGpl, toProcreate, toTailwind } from './formats.ts'
import { crc32 } from './zip.ts'

const COLORS = ['#958D84', '#BC4D4E', '#A6C296', '#ECECEA'].map((hex) => ({ hex }))

/** Reads a ZIP through its central directory, the way unzip tools do, checking each CRC. */
function readZip(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const end = bytes.length - 22
  expect(view.getUint32(end, true)).toBe(0x06054b50)
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const files = new Map<string, Uint8Array>()
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50)
    const method = view.getUint16(at + 10, true)
    const crc = view.getUint32(at + 16, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const extra = view.getUint16(at + 30, true)
    const comment = view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength))
    expect(method).toBe(0)
    expect(view.getUint32(local, true)).toBe(0x04034b50)
    const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = bytes.subarray(dataStart, dataStart + size)
    expect(crc32(data)).toBe(crc)
    files.set(name, data)
    at += 46 + nameLength + extra + comment
  }
  return files
}

/** Parses an ASE file into its groups and RGB colors. */
function readAse(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe('ASEF')
  expect([view.getUint16(4), view.getUint16(6)]).toEqual([1, 0])
  const blocks = view.getUint32(8)
  let at = 12
  const out: { type: string; name?: string; rgb?: number[]; colorType?: number }[] = []
  const readName = (p: number) => {
    const units = view.getUint16(p)
    let s = ''
    for (let i = 0; i < units - 1; i++) s += String.fromCharCode(view.getUint16(p + 2 + i * 2))
    expect(view.getUint16(p + 2 + (units - 1) * 2)).toBe(0)
    return { name: s, next: p + 2 + units * 2 }
  }
  for (let i = 0; i < blocks; i++) {
    const type = view.getUint16(at)
    const length = view.getUint32(at + 2)
    const body = at + 6
    if (type === 0xc001) out.push({ type: 'group-start', name: readName(body).name })
    else if (type === 0xc002) out.push({ type: 'group-end' })
    else if (type === 0x0001) {
      const { name, next } = readName(body)
      expect(new TextDecoder().decode(bytes.subarray(next, next + 4))).toBe('RGB ')
      const rgb = [0, 1, 2].map((k) => Math.round(view.getFloat32(next + 4 + k * 4) * 255))
      out.push({ type: 'color', name, rgb, colorType: view.getUint16(next + 16) })
      expect(next + 18 - body).toBe(length)
    }
    at = body + length
  }
  expect(at).toBe(bytes.length)
  return out
}

describe('names', () => {
  it('slugifies palette names', () => {
    expect(slugify('Velimer — commission!')).toBe('velimer-commission')
    expect(slugify('Café Fröhlich')).toBe('cafe-frohlich')
    expect(slugify('***')).toBe('palette')
  })

  it('makes a palette name from a file name', () => {
    expect(paletteNameFrom('velimer_commission-v2.png')).toBe('velimer commission v2')
    expect(paletteNameFrom('Pasted image')).toBe('Pasted image')
  })
})

describe('rgbToHsb', () => {
  it('matches known values', () => {
    expect(rgbToHsb(255, 0, 0)).toEqual({ hue: 0, saturation: 1, brightness: 1 })
    expect(rgbToHsb(0, 0, 255).hue).toBeCloseTo(2 / 3)
    expect(rgbToHsb(0, 0, 0)).toEqual({ hue: 0, saturation: 0, brightness: 0 })
    const gray = rgbToHsb(128, 128, 128)
    expect(gray.saturation).toBe(0)
    expect(gray.brightness).toBeCloseTo(128 / 255)
  })
})

describe('Procreate .swatches', () => {
  it('is a valid ZIP with Swatches.json in HSB', () => {
    const files = readZip(toProcreate('Velimer', COLORS))
    expect([...files.keys()]).toEqual(['Swatches.json'])
    const json = JSON.parse(new TextDecoder().decode(files.get('Swatches.json')))
    expect(json).toHaveLength(1)
    expect(json[0].name).toBe('Velimer')
    expect(json[0].swatches).toHaveLength(4)
    const { hue, saturation, brightness, alpha, colorSpace } = json[0].swatches[1]
    // Back to RGB: #BC4D4E.
    const [r, g, b] = hexToRgb('#BC4D4E')
    expect(brightness).toBeCloseTo(r / 255)
    expect(saturation).toBeCloseTo((r - g) / r)
    expect(hue).toBeCloseTo(1 - (b - g) / (r - g) / 6)
    expect([alpha, colorSpace]).toEqual([1, 0])
  })

  it('caps at 30 colors, as Procreate does', () => {
    const many = Array.from({ length: 40 }, () => ({ hex: '#123456' }))
    const json = JSON.parse(new TextDecoder().decode(readZip(toProcreate('x', many)).get('Swatches.json')))
    expect(json[0].swatches).toHaveLength(PROCREATE_MAX)
  })

  it('is byte-for-byte repeatable', () => {
    expect(toProcreate('a', COLORS)).toEqual(toProcreate('a', COLORS))
  })
})

describe('Adobe .ase', () => {
  it('writes a named group of RGB colors', () => {
    const blocks = readAse(toAse('Velimer — commission', COLORS))
    expect(blocks[0]).toEqual({ type: 'group-start', name: 'Velimer — commission' })
    expect(blocks.at(-1)).toEqual({ type: 'group-end' })
    const colors = blocks.slice(1, -1)
    expect(colors.map((c) => c.name)).toEqual(COLORS.map((c) => c.hex))
    expect(colors.map((c) => c.rgb)).toEqual(COLORS.map((c) => hexToRgb(c.hex)))
    expect(colors.every((c) => c.colorType === 2)).toBe(true)
  })

  it('handles names outside the basic plane', () => {
    expect(readAse(toAse('Palette 🎨', COLORS))[0].name).toBe('Palette 🎨')
  })
})

describe('GIMP .gpl', () => {
  it('writes the header and one RGB row per color', () => {
    const lines = toGpl('Velimer', COLORS).split('\n')
    expect(lines.slice(0, 4)).toEqual(['GIMP Palette', 'Name: Velimer', 'Columns: 4', '#'])
    expect(lines[4]).toBe('149 141 132\t#958D84')
    expect(lines[5]).toBe('188  77  78\t#BC4D4E')
    expect(lines).toHaveLength(4 + COLORS.length + 1)
  })
})

describe('CSS and Tailwind', () => {
  it('writes numbered custom properties', () => {
    const css = toCss('Velimer commission', COLORS)
    expect(css).toContain(':root {')
    expect(css).toContain('  --velimer-commission-1: #958d84;')
    expect(css).toContain('  --velimer-commission-4: #ececea;')
  })

  it('writes a Tailwind v4 @theme block', () => {
    const tw = toTailwind('Velimer', COLORS)
    expect(tw).toContain('@theme {')
    expect(tw).toContain('  --color-velimer-2: #bc4d4e;')
  })

  it('cannot be broken out of the comment by the palette name', () => {
    expect(toCss('x */ body { color: red }', COLORS).split('*/')).toHaveLength(2)
  })
})
