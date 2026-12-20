import { describe, expect, it } from 'vitest'
import type { ValueStats } from '../engine/study.ts'
import { temperatureVerdict, valueVerdict } from './verdicts.ts'

const values = (mean: number, low: number, high: number, key: ValueStats['key']): ValueStats => ({
  histogram: [],
  mean,
  low,
  high,
  key,
})

const temps = (warm: number, cool: number, neutral: number) => ({
  warm: { share: warm, hex: null },
  cool: { share: cool, hex: null },
  neutral: { share: neutral, hex: null },
})

describe('valueVerdict', () => {
  it('names the key and the range', () => {
    const v = valueVerdict(values(0.61, 0.24, 0.92, 'mid'))
    expect(v.title).toBe('Mid-key')
    expect(v.detail).toContain('between L 24 and L 92, averaging L 61')
  })

  it('notes narrow and wide ranges', () => {
    expect(valueVerdict(values(0.3, 0.2, 0.4, 'low')).detail).toContain('narrow')
    expect(valueVerdict(values(0.8, 0.1, 0.98, 'high')).detail).toContain('wide')
  })
})

describe('temperatureVerdict', () => {
  it('reads the balance', () => {
    expect(temperatureVerdict(temps(0.6, 0.2, 0.2)).title).toBe('Warm-leaning')
    expect(temperatureVerdict(temps(0.1, 0.5, 0.4)).title).toBe('Cool-leaning')
    expect(temperatureVerdict(temps(0.35, 0.3, 0.35)).title).toBe('Balanced')
    expect(temperatureVerdict(temps(0.2, 0.1, 0.7)).title).toBe('Mostly neutral')
    expect(temperatureVerdict(temps(0.6, 0.2, 0.2)).detail).toContain('60% warm, 20% cool, 20% neutral')
  })
})
