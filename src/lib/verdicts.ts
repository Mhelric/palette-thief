import type { TemperatureStats, ValueStats } from '../engine/study.ts'

export interface Verdict {
  title: string
  detail: string
}

const L = (v: number) => `L ${Math.round(v * 100)}`

/** Plain-language read of the value histogram. Phrased as an observation, not a grade. */
export function valueVerdict(v: ValueStats): Verdict {
  const range = `Most of it sits between ${L(v.low)} and ${L(v.high)}, averaging ${L(v.mean)}.`
  const spread = v.high - v.low
  const contrast =
    spread < 0.3 ? ' The range is narrow, so the piece reads soft and close in value.' : spread > 0.7 ? ' The range is wide, so lights and darks contrast strongly.' : ''
  switch (v.key) {
    case 'low':
      return { title: 'Low-key', detail: `Darks dominate. ${range}${contrast}` }
    case 'high':
      return { title: 'High-key', detail: `Lights dominate. ${range}${contrast}` }
    default:
      return { title: 'Mid-key', detail: `Values center on the middle range. ${range}${contrast}` }
  }
}

/** Plain-language read of the warm/cool/neutral split. */
export function temperatureVerdict({ warm, cool, neutral }: TemperatureStats): Verdict {
  const pct = (n: number) => `${Math.round(n * 100)}%`
  const counts = `${pct(warm.share)} warm, ${pct(cool.share)} cool, ${pct(neutral.share)} neutral.`
  if (neutral.share >= 0.6) return { title: 'Mostly neutral', detail: `Low-chroma colors carry the image. ${counts}` }
  if (warm.share >= cool.share * 2 && warm.share > 0) return { title: 'Warm-leaning', detail: `Warm colors outweigh cool ones at least two to one. ${counts}` }
  if (cool.share >= warm.share * 2 && cool.share > 0) return { title: 'Cool-leaning', detail: `Cool colors outweigh warm ones at least two to one. ${counts}` }
  return { title: 'Balanced', detail: `Warm and cool colors are within two to one of each other. ${counts}` }
}
