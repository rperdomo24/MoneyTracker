'use client'
import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { cx } from '@/lib/cx'
import { dmy, parseDmy, type DateKey } from '@/lib/dates'
import { Calendar } from './calendar'
import { Err, Input } from './inputs'

// A date field that is always dd/mm/aaaa. It hands out '' until what is written is a real date.
export function DateIn({ label, value, onChange, invalid, className }: { label: string; value: DateKey; onChange: (v: DateKey) => void; invalid?: boolean; className?: string }) {
  const [text, setText] = useState(value ? dmy(value) : '')
  const [seen, setSeen] = useState(value)
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState(false)
  // A value set from outside (reset, "Quitar", calendar) replaces the text; a half-typed one stays.
  if (value !== seen) { setSeen(value); if (value !== parseDmy(text)) setText(value ? dmy(value) : '') }
  const wrong = left && !!text && !parseDmy(text)

  return (
    <div className={cx('min-w-0', className ?? 'w-full')}>
      <div className="relative">
        <Input aria-label={label} inputMode="numeric" placeholder="dd/mm/aaaa" maxLength={10} value={text} invalid={invalid || wrong} className="pr-12"
          onChange={e => { setText(e.target.value); setLeft(false); onChange(parseDmy(e.target.value)) }} onBlur={() => setLeft(true)} />
        <button type="button" aria-label={`Abrir calendario: ${label}`} aria-expanded={open} onClick={() => setOpen(!open)} className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 grid place-items-center text-mute"><CalendarDays size={18} /></button>
      </div>
      {open && <div className="mt-2 p-3 rounded-3xl bg-card shadow-card ring-1 ring-line max-w-[340px]"><Calendar value={value} onPick={k => { onChange(k); setOpen(false) }} /></div>}
      <Err>{wrong ? 'Usa una fecha real en formato dd/mm/aaaa' : null}</Err>
    </div>
  )
}
