'use client'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { useTxForm } from '@/components/tx/tx-form-context'
import { TxRows } from '@/components/tx/tx-rows'
import { Async, Btn, Card, IconBtn, Pill } from '@/components/ui'
import { useTransactions } from '@/lib/api/queries'
import { useCalendarEvents, useDayTotals, useReminders, type CalendarEvent, type EventType, type Reminder } from '@/lib/api/calendar'
import { monthLabel, shiftMonth } from '@/lib/budgets'
import { dayKey, eventColor, eventHref, eventSubtitle, monthGrid, EVENT_META } from '@/lib/calendar'
import { cx } from '@/lib/cx'
import { fdate, today } from '@/lib/dates'
import { money } from '@/lib/money'
import { EventAction } from './event-action'
import { EVENT_ICONS } from './event-icons'
import { ReminderFormSheet } from './reminder-form'

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
type Sheet = { reminder?: Reminder; day: string } | null

export function Calendario() {
  const now = today()
  const [ym, setYm] = useState(() => ({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) }))
  const [selected, setSelected] = useState(() => Number(now.slice(8, 10)))
  const [sheet, setSheet] = useState<Sheet>(null)
  const [off, setOff] = useState<ReadonlySet<EventType>>(new Set())
  const toggle = (t: EventType) => setOff(s => { const n = new Set(s); if (!n.delete(t)) n.add(t); return n })
  const events = useCalendarEvents(ym.year, ym.month)
  const totals = useDayTotals(ym.year, ym.month)
  const reminders = useReminders(ym.year, ym.month)
  const go = (delta: number) => {
    const next = shiftMonth(ym.year, ym.month, delta)
    setYm(next)
    setSelected(dayKey(next.year, next.month, 1).slice(0, 7) === now.slice(0, 7) ? Number(now.slice(8, 10)) : 1)
  }
  const monthDays = new Date(ym.year, ym.month, 0).getDate()
  const day = Math.min(selected, monthDays)
  const key = dayKey(ym.year, ym.month, day)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <IconBtn label="Mes anterior" onClick={() => go(-1)}><ChevronLeft size={18} /></IconBtn>
          <h2 className="font-bold text-[17px] min-w-[130px] text-center">{monthLabel(ym.year, ym.month)}</h2>
          <IconBtn label="Mes siguiente" onClick={() => go(1)}><ChevronRight size={18} /></IconBtn>
        </div>
        <Btn size="sm" v="primary" onClick={() => setSheet({ day: key })}><Plus size={15} />Recordatorio</Btn>
      </div>
      <Async query={events}>
        {all => {
          // Turning a type off in the legend hides it from the dots and the day list.
          const byDay = Object.fromEntries(Object.entries(all).map(([d, l]) => [d, l.filter(e => !off.has(e.type))]))
          return (
          <>
          <div className="grid lg:grid-cols-[1fr_380px] gap-5 items-start">
            <Card className="p-3 sm:p-5">
              <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-mute mb-2">{WEEKDAYS.map(w => <div key={w}>{w}</div>)}</div>
              <div className="grid grid-cols-7 gap-1">
                {monthGrid(ym.year, ym.month).flat().map((d, i, cells) => {
                  if (!d) {
                    // Days of the neighbouring months, dimmed and not selectable.
                    const lead = cells.indexOf(1)
                    const other = i < lead ? new Date(ym.year, ym.month - 1, 0).getDate() - lead + i + 1 : i - lead - monthDays + 1
                    return <div key={i} aria-hidden="true" className="aspect-square grid place-items-center text-[14px] text-mute opacity-40">{other}</div>
                  }
                  const list = byDay[String(d)] ?? []
                  // Dots follow the legend (colour = kind of event); faded once everything of that kind is settled.
                  const dots = new Map<string, boolean>()
                  for (const e of list) { const c = EVENT_META[e.type]?.color ?? '#64748b'; dots.set(c, (dots.get(c) ?? true) && e.status === 'Paid') }
                  const isSelected = d === day
                  return (
                    <button key={i} type="button" onClick={() => setSelected(d)} aria-pressed={isSelected}
                      aria-label={`${d} de ${monthLabel(ym.year, ym.month).toLowerCase()}${list.length ? `, ${list.length} ${list.length === 1 ? 'evento' : 'eventos'}` : ''}`}
                      className={cx('aspect-square rounded-2xl flex flex-col items-center justify-center gap-1 text-[14px] font-semibold transition', isSelected ? 'bg-brand text-white' : 'hover:bg-soft', dayKey(ym.year, ym.month, d) === now && !isSelected && 'ring-2 ring-brand2/40')}>
                      {d}
                      <span className="flex gap-0.5 h-1.5">{[...dots].slice(0, 3).map(([c, done]) => <span key={c} className={cx('w-1.5 h-1.5 rounded-full', done && 'opacity-35')} style={{ background: isSelected ? '#fff' : c }} />)}</span>
                    </button>
                  )
                })}
              </div>
            </Card>
            <Card className="p-5">
              <h3 className="font-bold capitalize">{fdate(key, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
              <DayTotalsLine totals={totals.data?.[String(day)]} />
              <h4 className="mt-4 text-[12px] font-bold uppercase text-mute">Programado</h4>
              <DayEvents list={byDay[String(day)] ?? []} reminders={reminders.data ?? []} onEdit={r => setSheet({ reminder: r, day: key })} />
              <h4 className="mt-4 mb-2 text-[12px] font-bold uppercase text-mute">Movimientos</h4>
              <DayMovements day={key} />
            </Card>
          </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipos de evento">
              {(Object.keys(EVENT_META) as EventType[]).map(t => (
                <button key={t} type="button" aria-pressed={!off.has(t)} onClick={() => toggle(t)} className={cx('h-8 px-3 rounded-full text-[13px] font-semibold inline-flex items-center gap-2', off.has(t) ? 'bg-soft text-mute line-through' : 'bg-soft')}>
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: EVENT_META[t]?.color }} aria-hidden="true" />{EVENT_META[t]?.label ?? t}
                </button>
              ))}
            </div>
          </>
          )
        }}
      </Async>
      {sheet && <ReminderFormSheet key={sheet.reminder?.id ?? 'new'} reminder={sheet.reminder} day={sheet.day} close={() => setSheet(null)} />}
    </div>
  )
}

// What actually happened that day.
function DayMovements({ day }: { day: string }) {
  const { openDetail } = useTxForm()
  const q = useTransactions({ timePeriod: 'Custom', fromDate: day, toDate: day, accountIds: [], categoryIds: [], types: [], searchText: '' })
  if (q.isError) return <p role="alert" className="text-neg text-[14px] font-semibold">{q.error.message}</p>
  if (q.isPending || q.isPlaceholderData) return <p className="text-mute text-[14px]" role="status">Cargando…</p>
  const list = q.data?.transactions ?? []
  return list.length ? <TxRows txs={list} onOpen={openDetail} hideDays /> : <p className="text-mute text-[14px]">Sin movimientos este día.</p>
}

function DayTotalsLine({ totals }: { totals?: { income: number; expense: number } }) {
  if (!totals || (!totals.income && !totals.expense)) return null
  return (
    <p className="text-[13px] mt-1 num">
      {totals.income > 0 && <span className="text-pos font-semibold">+{money(totals.income)}</span>}
      {totals.income > 0 && totals.expense > 0 && <span className="text-mute"> · </span>}
      {totals.expense > 0 && <span className="font-semibold">−{money(Math.abs(totals.expense))}</span>}
    </p>
  )
}

function DayEvents({ list, reminders, onEdit }: { list: CalendarEvent[]; reminders: Reminder[]; onEdit: (r: Reminder) => void }) {
  if (!list.length) return <p className="text-mute text-[14px] mt-2">No hay nada programado.</p>
  return (
    <ul className="mt-1 flex flex-col gap-1">
      {list.map((e, i) => {
        const reminder = e.type === 'Reminder' ? reminders.find(r => r.id === e.entityId) : undefined
        const href = eventHref(e)
        const body = (
          <>
            <span className="shrink-0" style={{ color: eventColor(e) }} aria-hidden="true">{(() => { const Icon = EVENT_ICONS[e.type]; return <Icon size={18} /> })()}</span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-[15px] truncate">{e.title}</span>
              <span className="block text-mute text-[12px] truncate">{[EVENT_META[e.type]?.label, eventSubtitle(e)].filter(Boolean).join(' · ')}</span>
            </span>
            {e.status === 'Paid' && <Pill tone="pos">Pagado ✓</Pill>}
            {e.status === 'Overdue' && <Pill tone="warn">Vencido</Pill>}
            {e.amount != null && <span className="num font-bold text-[14px]">{money(Math.abs(e.amount))}</span>}
          </>
        )
        const cls = 'flex items-center gap-3 p-2.5 rounded-2xl hover:bg-soft/60 text-left w-full'
        return (
          <li key={i} className="flex items-center gap-2 [&>*:first-child]:flex-1 [&>*:first-child]:min-w-0">
            {reminder ? <button type="button" className={cls} aria-label={`Editar recordatorio ${e.title}`} onClick={() => onEdit(reminder)}>{body}</button>
              : href ? <Link href={href} className={cls}>{body}</Link>
              : <div className={cls}>{body}</div>}
            <EventAction event={e} />
          </li>
        )
      })}
    </ul>
  )
}
