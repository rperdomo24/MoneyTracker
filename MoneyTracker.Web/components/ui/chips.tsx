'use client'
import { cx } from '@/lib/cx'

type Props<T extends string> = { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string, string])[] }

export function Chips<T extends string>({ value, onChange, items }: Props<T>) {
  return (
    <div className="flex gap-2 overflow-x-auto no-sb -mx-6 px-6 pb-1">
      {items.map(([v, l, m]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={cx('shrink-0 text-left px-4 py-2.5 rounded-2xl transition', value === v ? 'bg-brand text-white' : 'bg-card shadow-card hover:bg-soft')}>
          <div className="text-[14px] font-semibold whitespace-nowrap">{l}</div>
          <div className={cx('num text-[12px]', value === v ? 'text-white/70' : 'text-mute')}>{m}</div>
        </button>
      ))}
    </div>
  )
}
