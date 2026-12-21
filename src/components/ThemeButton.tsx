import { useTheme } from '../app/useTheme.ts'
import { MoonIcon, SunIcon } from './icons.tsx'

/** Switches between the light and dark theme. Shows the theme it will switch to. */
export function ThemeButton() {
  const { theme, toggle } = useTheme()
  const next = theme === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to the ${next} theme`}
      title={`Switch to the ${next} theme`}
      className="press shrink-0 rounded-control p-[0.55em] text-text-dim hover:bg-surface-2 hover:text-text"
    >
      {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
    </button>
  )
}
