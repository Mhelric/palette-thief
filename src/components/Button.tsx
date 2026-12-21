import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'ghost' | 'quiet'

const base =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-control px-[0.95em] py-[0.5em] font-medium whitespace-nowrap ' +
  'press disabled:cursor-not-allowed disabled:opacity-40'

const variants: Record<Variant, string> = {
  primary: 'bg-focus text-on-focus hover:bg-text',
  ghost: 'border border-line text-text hover:bg-surface-2',
  quiet: 'text-text-dim hover:bg-surface-2 hover:text-text',
}

export function Button({
  variant = 'ghost',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={`${base} ${variants[variant]} ${className}`} {...rest} />
}
