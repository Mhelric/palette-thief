import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from './Button.tsx'
import { CloseIcon } from './icons.tsx'

/**
 * Service worker notices: a short "works offline now" after the first visit,
 * and an "update ready" prompt. The update waits for a click, because a
 * silent reload would throw away the image being studied.
 */
export function AppStatus() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Long sessions are common (an artist studies a piece for a while), so check for updates hourly.
      if (registration) setInterval(() => void registration.update(), 60 * 60 * 1000)
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    const t = setTimeout(() => setOfflineReady(false), 5000)
    return () => clearTimeout(t)
  }, [offlineReady, setOfflineReady])

  if (!offlineReady && !needRefresh) return null

  return (
    <div
      role="status"
      className="animate-rise fixed right-[clamp(8px,2vw,20px)] bottom-[clamp(8px,2vh,20px)] z-40 flex max-w-[min(360px,calc(100vw-16px))] items-center gap-3 rounded-panel border border-line bg-surface-2 py-2 pr-2 pl-3"
    >
      <p className="min-w-0 flex-1">
        {needRefresh ? 'A new version of Palette Thief is ready.' : 'Palette Thief now works offline.'}
      </p>
      {needRefresh && (
        <Button variant="primary" onClick={() => void updateServiceWorker(true)}>
          Reload
        </Button>
      )}
      <button
        type="button"
        onClick={() => {
          setOfflineReady(false)
          setNeedRefresh(false)
        }}
        aria-label="Dismiss"
        className="press rounded-control p-1.5 text-text-dim hover:bg-surface hover:text-text"
      >
        <CloseIcon size={14} />
      </button>
    </div>
  )
}
