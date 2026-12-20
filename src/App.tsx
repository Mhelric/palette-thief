import { useImageInput } from './app/useImageInput.ts'
import { useStudio } from './app/useStudio.ts'
import { StartScreen } from './components/StartScreen.tsx'
import { Studio } from './components/Studio.tsx'

/**
 * Two screens: Start (no image yet) and Studio (an image is open).
 * Both fill exactly one viewport; images can be dropped or pasted on either.
 */
export default function App() {
  const studio = useStudio()
  const dragging = useImageInput(studio.openFile)
  const { state } = studio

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
      {dragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-bg/85 p-6"
        >
          <div className="flex h-full w-full items-center justify-center rounded-panel border-2 border-dashed border-text-dim">
            <p className="font-display text-[clamp(28px,min(5vw,7vh),64px)]">Drop to steal its palette</p>
          </div>
        </div>
      )}
    </>
  )
}
