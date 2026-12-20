import { useEffect, useState } from 'react'
import { useImageInput } from './app/useImageInput.ts'
import { useStudio } from './app/useStudio.ts'
import { AppStatus } from './components/AppStatus.tsx'
import { StartScreen } from './components/StartScreen.tsx'
import { Studio } from './components/Studio.tsx'

/**
 * Two screens: Start (no image yet) and Studio (an image is open).
 * Both fill exactly one viewport; images can be dropped or pasted on either.
 */
export default function App() {
  const studio = useStudio()
  const dragging = useImageInput(studio.openFile)
  const { state, openFile } = studio
  const offlineSetup = useAfterFirstUse()

  // Installed app: images opened with "Open with Palette Thief" arrive here.
  useEffect(() => {
    window.launchQueue?.setConsumer(async ({ files }) => {
      const handle = files?.[0]
      if (handle && handle.kind === 'file') {
        const file = await (handle as FileSystemFileHandle).getFile()
        void openFile(file, file.name)
      }
    })
  }, [openFile])

  return (
    <>
      {state.image ? (
        <Studio studio={studio} />
      ) : (
        <StartScreen
          onFile={(file, name, credit) => void studio.openFile(file, name, credit)}
          opening={state.opening}
          openingName={state.openingName}
          error={state.error}
          onError={studio.fail}
          onDismissError={studio.dismissError}
        />
      )}
      {offlineSetup && <AppStatus />}
      {dragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 flex animate-fade items-center justify-center bg-bg/85 p-6"
        >
          <div className="flex h-full w-full animate-pop items-center justify-center rounded-panel border-2 border-dashed border-text-dim">
            <p className="font-display text-[clamp(28px,min(5vw,7vh),64px)]">Drop to steal its palette</p>
          </div>
        </div>
      )}
    </>
  )
}

/**
 * True once the person first interacts (or after 15s). The service worker is
 * registered then, not during first load: its offline download (~850KB) would
 * otherwise compete with the first paint on slow phones.
 */
function useAfterFirstUse(fallbackMs = 15_000): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const events = ['pointerdown', 'keydown', 'dragenter', 'paste'] as const
    const go = () => {
      cleanup()
      setReady(true)
    }
    const timer = window.setTimeout(go, fallbackMs)
    function cleanup() {
      window.clearTimeout(timer)
      for (const e of events) window.removeEventListener(e, go)
    }
    for (const e of events) window.addEventListener(e, go, { passive: true })
    return cleanup
  }, [fallbackMs])
  return ready
}
