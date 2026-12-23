'use client'
import { useState } from 'react'
import { cx } from '@/lib/cx'
import { addDays, dmy, parseDmy, today, type DateKey } from '@/lib/dates'
import { Calendar } from './calendar'
import { Input } from './inputs'

const chip = (on: boolean) => cx('h-10 px-4 rounded-2xl text-[14px] font-semibold', on ? 'bg-brand text-white' : 'bg-soft')

// "Hoy · Ayer · Otra…" with its own calendar, always dd/mm/aaaa: <input type="date"> follows the browser's language.
export function DatePick({ value, onChange }: { value: DateKey; onChange: (v: DateKey) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const quick = [[today(), 'Hoy'], [addDays(today(), -1), 'Ayer']] as const
  const other = !quick.some(([k]) => k === value)

  function toggle() {
    if (!open) setText(value ? dmy(value) : '')
    setOpen(!open)
  }

  return (
    <div>
      <div className="flex gap-2 flex-wrap">
        {quick.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => { onChange(k); setOpen(false) }} className={chip(value === k)}>{l}</button>)}
        <button type="button" aria-expanded={open} onClick={toggle} className={chip(other && !!value)}>{other && value ? dmy(value) : 'Otra…'}</button>
      </div>
      {open && (
        <div className="mt-3 p-3 rounded-3xl bg-card shadow-card max-w-[340px]">
          {/* Anything that is not a real date empties the value, so the form asks for it instead of keeping the old one. */}
          <Input aria-label="Otra fecha" inputMode="numeric" placeholder="dd/mm/aaaa" maxLength={10} value={text} onChange={e => { setText(e.target.value); onChange(parseDmy(e.target.value)) }} />
          <Calendar value={value} onPick={k => { onChange(k); setOpen(false) }} />
        </div>
      )}
    </div>
  )
}
