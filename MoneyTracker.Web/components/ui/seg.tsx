'use client'
import { cx } from '@/lib/cx'

type Props<T extends string> = { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; className?: string }

export function Seg<T extends string>({ value, onChange, options, className }: Props<T>) {
  return (
    <div role="radiogroup" className={cx('inline-flex p-1 bg-soft rounded-2xl', className)}>
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={cx('h-8 px-3.5 rounded-xl text-[13px] font-semibold transition', value === v ? 'bg-card text-ink shadow-sm' : 'text-mute hover:text-ink')}>{l}</button>
      ))}
    </div>
  )
}
