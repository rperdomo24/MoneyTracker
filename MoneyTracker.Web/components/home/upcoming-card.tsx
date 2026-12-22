'use client'
import Link from 'next/link'
import { EVENT_ICONS } from '@/components/calendar/event-icons'
import { Card, Section } from '@/components/ui'
import { useCalendarEvents, type CalendarEvent } from '@/lib/api/calendar'
import { eventColor, eventSubtitle, upcomingEvents } from '@/lib/calendar'
import { addDays, fdate, rel, today } from '@/lib/dates'
import { money } from '@/lib/money'

const DAYS = 14
// Money coming in (a loan installment is collected), as opposed to money going out.
const isIncoming = (e: CalendarEvent) => e.type === 'LoanInstallment' || e.type === 'LoanDue'

// Cuts, due dates, installments and reminders coming up in the next two weeks.
export function UpcomingCard({ hide, className }: { hide: boolean; className?: string }) {
  const from = today()
  const [y, m] = from.split('-').map(Number) as [number, number]
  const next = addDays(from, DAYS).split('-').map(Number) as [number, number]
  const a = useCalendarEvents(y, m)
  const b = useCalendarEvents(next[0], next[1])
  const rows = upcomingEvents([{ year: y, month: m, events: a.data }, { year: next[0], month: next[1], events: b.data }], from, DAYS).slice(0, 6)
  if (!rows.length) return null
  return (
    <Section title="Próximos 14 días" className={className} action={<Link href="/calendario" className="text-[14px] font-semibold text-brand2 dark:text-lime">Calendario</Link>}>
      <Card className="p-2">
        <ul>
          {rows.map(({ date, event }, i) => {
            const Icon = EVENT_ICONS[event.type]
            const color = eventColor(event)
            const incoming = isIncoming(event)
            return (
              <li key={`${date}-${event.type}-${event.entityId}-${i}`} className="flex items-center gap-3 p-2.5">
                <div className="w-11 text-center shrink-0 leading-tight">
                  <div className="num text-[20px] font-extrabold">{Number(date.slice(8))}</div>
                  <div className="text-mute text-[11px] font-bold uppercase">{fdate(date, { month: 'short' })}</div>
                </div>
                <span style={{ color }} aria-hidden="true"><Icon size={18} /></span>
                <div className="flex-1 min-w-0"><div className="font-semibold text-[15px] truncate">{event.title}</div><div className="text-mute text-[13px] truncate">{[rel(date), eventSubtitle(event)].filter(Boolean).join(' · ')}</div></div>
                {event.amount ? <span className={`num font-bold ${incoming ? 'text-pos' : ''}`}>{hide ? '••••' : `${incoming ? '+' : ''}${money(Math.abs(event.amount))}`}</span> : null}
              </li>
            )
          })}
        </ul>
      </Card>
    </Section>
  )
}
