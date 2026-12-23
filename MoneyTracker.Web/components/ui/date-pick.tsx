'use client'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { monthLabel, shiftMonth } from '@/lib/budgets'
import { dayKey, monthGrid } from '@/lib/calendar'
import { cx } from '@/lib/cx'
import { addDays, dmy, parseDmy, today, type DateKey } from '@/lib/dates'
import { IconBtn } from './icon-btn'
import { Input } from './inputs'

const chip = (on: boolean) => cx('h-10 px-4 rounded-2xl text-[14px] font-semibold', on ? 'bg-brand text-white' : 'bg-soft')
const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const monthOf = (k: DateKey) => ({ year: Number(k.slice(0, 4)), month: Number(k.slice(5, 7)) })

// "Hoy · Ayer · Otra…" with its own calendar, always dd/mm/aaaa: <input type="date"> follows the browser's language.
export function DatePick({ value, onChange }: { value: DateKey; onChange: (v: DateKey) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [view, setView] = useState(() => monthOf(value || today()))
  const quick = [[today(), 'Hoy'], [addDays(today(), -1), 'Ayer']] as const
  const other = !quick.some(([k]) => k === value)

  function toggle() {
    if (!open) { setText(value ? dmy(value) : ''); setView(monthOf(value || today())) }
    setOpen(!open)
  }
  function type(raw: string) {
    setText(raw)
    // Anything that is not a real date empties the value, so the form asks for it instead of keeping the old one.
    const key = parseDmy(raw)
    onChange(key)
    if (key) setView(monthOf(key))
  }

  return (
    <div>
      <div className="flex gap-2 flex-wrap">
        {quick.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => { onChange(k); setOpen(false) }} className={chip(value === k)}>{l}</button>)}
        <button type="button" aria-expanded={open} onClick={toggle} className={chip(other && !!value)}>{other && value ? dmy(value) : 'Otra…'}</button>
      </div>
      {open && (
        <div className="mt-3 p-3 rounded-3xl bg-card shadow-card max-w-[340px]">
          <Input aria-label="Otra fecha" inputMode="numeric" placeholder="dd/mm/aaaa" maxLength={10} value={text} onChange={e => type(e.target.value)} />
          <div className="flex items-center justify-between my-2">
            <IconBtn label="Mes anterior" onClick={() => setView(v => shiftMonth(v.year, v.month, -1))}><ChevronLeft size={18} /></IconBtn>
            <span className="font-bold text-[14px]">{monthLabel(view.year, view.month)}</span>
            <IconBtn label="Mes siguiente" onClick={() => setView(v => shiftMonth(v.year, v.month, 1))}><ChevronRight size={18} /></IconBtn>
          </div>
          <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-mute" aria-hidden="true">{WEEK.map((d, i) => <span key={i}>{d}</span>)}</div>
          <div className="grid grid-cols-7">
            {monthGrid(view.year, view.month).flat().map((d, i) => {
              if (!d) return <span key={i} />
              const k = dayKey(view.year, view.month, d)
              return (
                <button key={i} type="button" aria-label={dmy(k)} aria-pressed={k === value} onClick={() => { onChange(k); setOpen(false) }}
                  className={cx('h-10 rounded-xl text-[14px] num', k === value ? 'bg-brand text-white font-bold' : 'hover:bg-soft', k === today() && k !== value && 'ring-1 ring-brand2 font-bold')}>{d}</button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
