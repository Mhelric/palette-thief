import { useCallback, useEffect, useRef, useState } from 'react'
import { copyText } from '../lib/clipboard.ts'

/** Copies text and remembers what was copied for a moment, for "Copied" feedback. */
export function useCopy(feedbackMs = 1400) {
  const [copied, setCopied] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = useCallback(
    async (text: string, key = text) => {
      const ok = await copyText(text)
      if (!ok) return false
      window.clearTimeout(timer.current)
      setCopied(key)
      timer.current = window.setTimeout(() => setCopied(null), feedbackMs)
      return true
    },
    [feedbackMs],
  )

  return { copied, copy }
}
