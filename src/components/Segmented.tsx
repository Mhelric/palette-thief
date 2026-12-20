import { useRef, type KeyboardEvent } from 'react'
import { useIndicator } from '../app/useIndicator.ts'

interface Props<T extends string | number> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}

/** A row of mutually exclusive choices (a radio group). Arrow keys move the choice. */
export function Segmented<T extends string | number>({ options, value, onChange, label }: Props<T>) {
  const group = useRef<HTMLDivElement>(null)
  const pill = useIndicator(group, options.findIndex((o) => o.value === value))

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = options.findIndex((o) => o.value === value)
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (at + step + options.length) % options.length
    onChange(options[next].value)
    group.current?.querySelectorAll<HTMLButtonElement>('[role=radio]')[next]?.focus()
  }

  return (
    <div ref={group} role="radiogroup" aria-label={label} onKeyDown={onKey} className="relative flex rounded-control bg-bg p-0.5">
      <span ref={pill} aria-hidden="true" className="indicator absolute top-0.5 bottom-0.5 left-0 rounded-[4px] bg-surface-2 opacity-0" />
      {options.map((o) => {
        const checked = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            data-indicator-item
            onClick={() => onChange(o.value)}
            className={`press relative flex-1 rounded-[4px] px-2 py-[0.25em] ${checked ? 'text-text' : 'text-text-dim hover:text-text'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
