'use client'
import { CalendarDays } from 'lucide-react'
import Link from 'next/link'
import { Card, Section } from '@/components/ui'
import { useCalendarEvents } from '@/lib/api/calendar'
import { eventColor, eventSubtitle, upcomingEvents } from '@/lib/calendar'
import { addDays, rel, today } from '@/lib/dates'
import { money } from '@/lib/money'

const DAYS = 14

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
          {rows.map(({ date, event }, i) => (
            <li key={`${date}-${event.type}-${event.entityId}-${i}`} className="flex items-center gap-3 p-2.5">
              <span className="w-10 h-10 rounded-2xl grid place-items-center text-white shrink-0" style={{ background: eventColor(event) }} aria-hidden="true"><CalendarDays size={18} /></span>
              <div className="flex-1 min-w-0"><div className="font-semibold text-[15px] truncate">{event.title}</div><div className="text-mute text-[13px] truncate">{rel(date)} · {eventSubtitle(event)}</div></div>
              {event.amount ? <span className="num font-semibold">{hide ? '••••' : money(Math.abs(event.amount))}</span> : null}
            </li>
          ))}
        </ul>
      </Card>
    </Section>
  )
}
