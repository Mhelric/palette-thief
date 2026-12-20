import { describe, expect, it } from 'vitest'
import { fitSize } from './decode.ts'

describe('fitSize', () => {
  it('shrinks the long side to the limit and keeps the aspect ratio', () => {
    expect(fitSize(1536, 2048, 512)).toEqual({ width: 384, height: 512 })
    expect(fitSize(1920, 1357, 512)).toEqual({ width: 512, height: 362 })
  })

  it('never upscales small images', () => {
    expect(fitSize(300, 200, 512)).toEqual({ width: 300, height: 200 })
  })

  it('never returns a zero dimension for extreme panoramas', () => {
    expect(fitSize(10000, 5, 512)).toEqual({ width: 512, height: 1 })
  })
})
