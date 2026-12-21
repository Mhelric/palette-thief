import { useCallback, useEffect, useRef, useState } from 'react'
import type { OpenedImage, PaletteRun } from '../engine/api.ts'
import { getEngine } from '../engine/client.ts'

export const MIN_UI_COLORS = 3
export const MAX_UI_COLORS = 12
export const DEFAULT_COLORS = 8

export interface LoadedImage {
  name: string
  /** Who made it, when known (the built-in samples); prefills the share card credit. */
  credit?: string
  url: string
  opened: OpenedImage
}

export interface StudioOptions {
  colors: number
  ignoreBackground: boolean
}

export interface StudioState {
  image: LoadedImage | null
  /** True while a new image is being decoded. */
  opening: boolean
  /** Name of the image being opened, for the loading message. */
  openingName: string | null
  options: StudioOptions
  result: PaletteRun | null
  /** True while a palette run for the current options is in flight. */
  analyzing: boolean
  error: string | null
}

type InternalState = Omit<StudioState, 'analyzing'> & {
  /** Which image + options the current result (or error) belongs to. */
  settledKey: string | null
}

const keyFor = (id: number, { colors, ignoreBackground }: StudioOptions) => `${id}:${colors}:${ignoreBackground}`

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * All Studio state in one place: the open image, the palette options and the
 * latest palette. Out-of-order worker replies are dropped by request id, so a
 * fast slider drag always settles on the palette for the final value.
 */
export function useStudio() {
  const [state, setState] = useState<InternalState>({
    image: null,
    opening: false,
    openingName: null,
    options: { colors: DEFAULT_COLORS, ignoreBackground: true },
    result: null,
    settledKey: null,
    error: null,
  })
  const openRequest = useRef(0)
  const paletteRequest = useRef(0)
  const current = useRef<LoadedImage | null>(null)

  const openFile = useCallback(async (blob: Blob, name: string, credit?: string) => {
    if (blob.type && !blob.type.startsWith('image/')) {
      setState((s) => ({ ...s, error: `"${name}" isn't an image. Try a JPG, PNG, WebP or AVIF.` }))
      return
    }
    const request = ++openRequest.current
    setState((s) => ({ ...s, opening: true, openingName: name, error: null }))
    try {
      const opened = await getEngine().openImage(blob)
      if (request !== openRequest.current) return
      const previous = current.current
      const image: LoadedImage = { name, credit, url: URL.createObjectURL(blob), opened }
      current.current = image
      setState((s) => ({ ...s, image, opening: false, openingName: null, result: null }))
      if (previous) {
        URL.revokeObjectURL(previous.url)
        void getEngine().closeImage(previous.opened.id)
      }
    } catch (err) {
      if (request !== openRequest.current) return
      // iPhone photos are HEIC, which only Safari can decode.
      const heic = /\.(heic|heif)$/i.test(name) || /image\/hei[cf]/.test(blob.type)
      const message = heic
        ? `"${name}" is an iPhone HEIC photo, which this browser can't read. Open it in Safari, or convert it to JPG first.`
        : errorMessage(err)
      setState((s) => ({ ...s, opening: false, openingName: null, error: message }))
    }
  }, [])

  const close = useCallback(() => {
    openRequest.current++
    const previous = current.current
    current.current = null
    if (previous) {
      URL.revokeObjectURL(previous.url)
      void getEngine().closeImage(previous.opened.id)
    }
    setState((s) => ({ ...s, image: null, result: null, opening: false, openingName: null, settledKey: null }))
  }, [])

  const setOptions = useCallback((patch: Partial<StudioOptions>) => {
    setState((s) => ({ ...s, options: { ...s.options, ...patch } }))
  }, [])

  const dismissError = useCallback(() => setState((s) => ({ ...s, error: null })), [])
  const fail = useCallback((message: string) => setState((s) => ({ ...s, error: message })), [])

  // Re-run the palette whenever the image or the options change.
  const imageId = state.image?.opened.id
  const { colors, ignoreBackground } = state.options
  useEffect(() => {
    if (imageId === undefined) return
    const request = ++paletteRequest.current
    const settledKey = keyFor(imageId, { colors, ignoreBackground })
    getEngine()
      .paletteFor(imageId, { colors, ignoreBackground })
      .then((result) => {
        if (request === paletteRequest.current) setState((s) => ({ ...s, result, settledKey }))
      })
      .catch((err: unknown) => {
        if (request === paletteRequest.current) setState((s) => ({ ...s, settledKey, error: errorMessage(err) }))
      })
  }, [imageId, colors, ignoreBackground])

  const { settledKey, ...rest } = state
  const view: StudioState = {
    ...rest,
    analyzing: state.image !== null && settledKey !== keyFor(state.image.opened.id, state.options),
  }

  return { state: view, openFile, close, setOptions, dismissError, fail }
}

export type Studio = ReturnType<typeof useStudio>
