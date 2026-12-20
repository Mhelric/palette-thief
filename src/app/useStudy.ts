import { useEffect, useState } from 'react'
import type { StudyRun } from '../engine/api.ts'
import { getEngine } from '../engine/client.ts'

interface Settled {
  imageId: number
  ignoreBackground: boolean
  study: StudyRun | null
  error: string | null
}

/**
 * The value/temperature study for the open image. Fetched only once a view
 * needs it, then kept. While a new study for the same image is on its way
 * (e.g. after flipping "Ignore background") the previous one stays on screen.
 */
export function useStudy(imageId: number | undefined, ignoreBackground: boolean, enabled: boolean) {
  const [settled, setSettled] = useState<Settled | null>(null)
  const current = settled !== null && settled.imageId === imageId && settled.ignoreBackground === ignoreBackground

  useEffect(() => {
    if (!enabled || imageId === undefined || current) return
    let live = true
    getEngine()
      .studyFor(imageId, { ignoreBackground })
      .then((study) => live && setSettled({ imageId, ignoreBackground, study, error: null }))
      .catch(
        (err: unknown) =>
          live &&
          setSettled({ imageId, ignoreBackground, study: null, error: err instanceof Error ? err.message : String(err) }),
      )
    return () => {
      live = false
    }
  }, [enabled, imageId, ignoreBackground, current])

  const sameImage = settled !== null && settled.imageId === imageId
  return {
    study: sameImage ? settled.study : null,
    error: current ? settled.error : null,
    loading: enabled && imageId !== undefined && !current,
  }
}
