import type { Oklch } from '../engine/color.ts'

/** 0.1972 -> "19.7%". Tiny non-zero shares never round down to "0.0%". */
export function percent(share: number): string {
  if (share > 0 && share < 0.001) return '<0.1%'
  return `${(share * 100).toFixed(1)}%`
}

/** OKLCH as a compact label: "L 56  C 0.14  H 22°". Hue is hidden for near-grays, where it means nothing. */
export function lchLabel({ l, c, h }: Oklch): string {
  const hue = c < 0.02 ? '—' : `${Math.round(h)}°`
  return `L ${Math.round(l * 100)}  C ${c.toFixed(2)}  H ${hue}`
}

/** Strips the folder and keeps a file name readable in narrow spaces. */
export function shortName(name: string, max = 32): string {
  const base = name.split(/[\\/]/).pop() ?? name
  if (base.length <= max) return base
  const dot = base.lastIndexOf('.')
  const ext = dot > 0 && base.length - dot <= 6 ? base.slice(dot) : ''
  return `${base.slice(0, max - ext.length - 1)}…${ext}`
}
