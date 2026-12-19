import { describe, expect, it } from 'vitest'
import { capabilities, ENGINE_VERSION, ping } from './api.ts'

describe('engine api', () => {
  it('echoes the value it was sent, with the engine version', () => {
    expect(ping('hello')).toEqual({ version: ENGINE_VERSION, echo: 'hello' })
  })

  it('reports browser features found in the given scope', () => {
    const browserLike = { OffscreenCanvas: class {}, createImageBitmap: () => {} }
    expect(capabilities(browserLike)).toEqual({ offscreenCanvas: true, createImageBitmap: true })
  })

  it('reports missing features as false', () => {
    expect(capabilities({})).toEqual({ offscreenCanvas: false, createImageBitmap: false })
  })
})
