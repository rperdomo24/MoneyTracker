import { addDays, type DateKey } from './dates'
import type { CalendarEvent, EventType } from './api/calendar'
import { frequencyLabel } from './recurring'
import type { Frequency } from './api/recurring'

// Monday-first month layout: null cells pad the first and last week.
export function monthGrid(year: number, month: number): (number | null)[][] {
  const lead = (new Date(year, month - 1, 1).getDay() + 6) % 7
  const days = new Date(year, month, 0).getDate()
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
}

export const dayKey = (year: number, month: number, day: number): string => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

export const EVENT_META: Record<EventType, { label: string; color: string }> = {
  CreditCut: { label: 'Corte de tarjeta', color: '#6366f1' },
  CreditDue: { label: 'Pago de tarjeta', color: '#dc2626' },
  Recurring: { label: 'Recurrente', color: '#0d9488' },
  LoanInstallment: { label: 'Cuota de préstamo', color: '#d97706' },
  LoanDue: { label: 'Vence préstamo', color: '#d97706' },
  GoalDeadline: { label: 'Fecha de meta', color: '#2563eb' },
  GoalContribution: { label: 'Aporte a meta', color: '#16a34a' },
  Reminder: { label: 'Recordatorio', color: '#7c3aed' },
}
export const eventColor = (e: CalendarEvent): string => e.color || EVENT_META[e.type]?.color || '#64748b'

// The API writes subtitles in English; known shapes are translated, anything else is shown as it comes.
export function eventSubtitle(e: CalendarEvent): string {
  const s = e.subtitle ?? ''
  let m: RegExpMatchArray | null
  switch (e.type) {
    case 'CreditCut': return 'Cierra el estado de cuenta'
    case 'CreditDue': return e.status === 'Paid' ? 'Pagado' : e.status === 'Overdue' ? `Vencido${e.amount ? ` · ${s.split(' · ')[1]}` : ''}` : (m = s.match(/^Payment due · (.+)$/)) ? `Pago pendiente · ${m[1]}` : 'Fecha de pago'
    case 'Recurring': { const [freq, ...rest] = s.split(' · '); return [frequencyLabel(freq as Frequency), ...rest].join(' · ') }
    case 'LoanInstallment': return (m = s.match(/^Paid · #(\d+)$/)) ? `Pagada · cuota ${m[1]}` : (m = s.match(/^Overdue · #(\d+)$/)) ? `Vencida · cuota ${m[1]}` : (m = s.match(/^Installment #(\d+)$/)) ? `Cuota ${m[1]}` : s
    case 'LoanDue': return s === 'Paid' ? 'Pagado' : s === 'Overdue' ? 'Vencido' : 'Vence el pago'
    case 'GoalDeadline': return (m = s.match(/^Goal deadline · (.+)% reached$/)) ? `Fecha límite · ${m[1]}% logrado` : s
    case 'GoalContribution': return (m = s.match(/^Save (.+) · (.+)% reached$/)) ? `Aporta ${m[1]} · ${m[2]}% logrado` : (m = s.match(/^Contribution reminder · (.+)% reached$/)) ? `Recordatorio de aporte · ${m[1]}% logrado` : s
    default: return s
  }
}

// Blazor routes the API still sends, mapped to this app's routes.
export function blazorHref(u?: string | null): string | null {
  if (!u) return null
  const account = u.match(/^\/accounts\/(\d+)$/)
  if (account) return `/cuentas/${account[1]}`
  return ({ '/recurring': '/planear/recurrentes', '/loans': '/prestamos', '/goals': '/planear/metas', '/settings#email-import': '/movimientos' } as Record<string, string>)[u] ?? null
}
export const eventHref = (e: CalendarEvent): string | null => blazorHref(e.navigationUrl)

export type ReminderForm = { title: string; date: string; notes: string; color: string; repeat: boolean; frequency: Frequency; until: string }
export type ReminderErrors = Partial<Record<'title' | 'date' | 'until', string>>
const DAY = /^\d{4}-\d{2}-\d{2}$/

export function validateReminder(f: ReminderForm): ReminderErrors {
  const e: ReminderErrors = {}
  if (!f.title.trim()) e.title = 'Escribe un título'
  if (!DAY.test(f.date)) e.date = 'Elige la fecha'
  if (f.repeat && f.until) {
    if (!DAY.test(f.until)) e.until = 'Elige una fecha válida'
    else if (DAY.test(f.date) && f.until < f.date) e.until = 'Debe ser igual o posterior a la fecha'
  }
  return e
}

export type Upcoming = { date: DateKey; event: CalendarEvent }
// Events from `from` through the next `days` days, in date order. `months` holds each month's events keyed by day of month.
export function upcomingEvents(months: readonly { year: number; month: number; events?: Record<string, CalendarEvent[]> }[], from: DateKey, days: number): Upcoming[] {
  const out: Upcoming[] = []
  for (let i = 0; i <= days; i++) {
    const date = addDays(from, i)
    const [y, m, d] = date.split('-').map(Number)
    const list = months.find(x => x.year === y && x.month === m)?.events?.[String(d)] ?? []
    for (const event of list) out.push({ date, event })
  }
  return out
}
