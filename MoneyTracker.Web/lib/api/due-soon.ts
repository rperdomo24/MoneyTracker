'use client'
import { upcomingEvents } from '@/lib/calendar'
import { addDays, today } from '@/lib/dates'
import { isPending } from '@/lib/recurring'
import { useCalendarEvents } from './calendar'
import { useLoans } from './loans'
import { useRecurring } from './recurring'

const PAYMENTS = ['CreditDue', 'LoanInstallment', 'LoanDue', 'Recurring']
const DAYS = 3

// Payments and collections due within three days or already late. undefined while it is not known.
export function useDueSoon(): number | undefined {
  const from = today()
  const [y, m] = from.split('-').map(Number) as [number, number]
  const [ny, nm] = addDays(from, DAYS).split('-').map(Number) as [number, number]
  const a = useCalendarEvents(y, m)
  const b = useCalendarEvents(ny, nm)
  const recurring = useRecurring()
  const loans = useLoans()
  if (!a.data || !b.data || !recurring.data || !loans.data) return undefined
  const late = (Array.isArray(recurring.data) ? recurring.data : []).filter(r => isPending(r, from))
  const soon = upcomingEvents([{ year: y, month: m, events: a.data }, { year: ny, month: nm, events: b.data }], from, DAYS)
    .filter(({ event }) => PAYMENTS.includes(event.type) && event.status !== 'Paid' && !(event.type === 'Recurring' && late.some(r => r.id === event.entityId)))
  const overdue = (Array.isArray(loans.data) ? loans.data : []).filter(l => l.status === 'Active' && l.isOverdue && !soon.some(s => s.event.entityId === l.id && s.event.type.startsWith('Loan')))
  return soon.length + late.length + overdue.length
}
