import { useRef, type KeyboardEvent } from 'react'
import { useIndicator } from '../app/useIndicator.ts'

export interface TabItem<T extends string> {
  id: T
  label: string
}

interface Props<T extends string> {
  tabs: TabItem<T>[]
  value: T
  onChange: (id: T) => void
  label: string
  /** id prefix: tab buttons get `${idPrefix}-tab-${id}`, panels should use `${idPrefix}-panel`. */
  idPrefix: string
  className?: string
}

/** Segmented tabs. Arrow keys move between them, like any native tab bar. */
export function Tabs<T extends string>({ tabs, value, onChange, label, idPrefix, className = '' }: Props<T>) {
  const list = useRef<HTMLDivElement>(null)
  const pill = useIndicator(list, tabs.findIndex((t) => t.id === value))

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((t) => t.id === value)
    const next =
      e.key === 'ArrowRight' ? (at + 1) % tabs.length
      : e.key === 'ArrowLeft' ? (at - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? tabs.length - 1
      : -1
    if (next < 0) return
    e.preventDefault()
    onChange(tabs[next].id)
    list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus()
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      onKeyDown={onKey}
      className={`relative flex items-center gap-0.5 rounded-control bg-bg p-0.5 ${className}`}
    >
      <span ref={pill} aria-hidden="true" className="indicator absolute top-0.5 bottom-0.5 left-0 rounded-[4px] bg-surface-2 opacity-0" />
      {tabs.map((t) => {
        const selected = t.id === value
        return (
          <button
            key={t.id}
            id={`${idPrefix}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={selected ? 0 : -1}
            data-indicator-item
            onClick={() => onChange(t.id)}
            className={`press relative flex-1 rounded-[4px] px-[0.9em] py-[0.3em] whitespace-nowrap ${
              selected ? 'text-text' : 'text-text-dim hover:text-text'
            }`}
          >
            {t.label}
          </button>
        )
      })}
    </div>
  )
}
