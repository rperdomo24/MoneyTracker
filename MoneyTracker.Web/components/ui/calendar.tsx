'use client'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { monthLabel, shiftMonth } from '@/lib/budgets'
import { dayKey, monthGrid } from '@/lib/calendar'
import { cx } from '@/lib/cx'
import { dmy, today, type DateKey } from '@/lib/dates'
import { IconBtn } from './icon-btn'

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const monthOf = (k: DateKey) => ({ year: Number(k.slice(0, 4)), month: Number(k.slice(5, 7)) })

export function Calendar({ value, onPick }: { value: DateKey; onPick: (v: DateKey) => void }) {
  const [view, setView] = useState(() => monthOf(value || today()))
  // Follows the value when it is typed by hand.
  const [seen, setSeen] = useState(value)
  if (value !== seen) { setSeen(value); if (value) setView(monthOf(value)) }

  return (
    <>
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
            <button key={i} type="button" aria-label={dmy(k)} aria-pressed={k === value} onClick={() => onPick(k)}
              className={cx('h-10 rounded-xl text-[14px] num', k === value ? 'bg-brand text-white font-bold' : 'hover:bg-soft', k === today() && k !== value && 'ring-1 ring-brand2 font-bold')}>{d}</button>
          )
        })}
      </div>
    </>
  )
}
