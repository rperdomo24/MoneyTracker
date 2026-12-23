import type { Frequency, Recurring } from './api/recurring'
import { today } from './dates'
import { parseMoney } from './money'

export const FREQUENCIES: readonly (readonly [Frequency, string])[] = [
  ['Daily', 'Cada día'], ['Weekly', 'Cada semana'], ['BiWeekly', 'Cada 2 semanas'], ['Monthly', 'Cada mes'], ['BiMonthly', 'Cada 2 meses'], ['Quarterly', 'Cada 3 meses'], ['Yearly', 'Cada año'],
]
export const frequencyLabel = (f: Frequency) => FREQUENCIES.find(x => x[0] === f)?.[1] ?? f

// Charges per month, to turn every item into a monthly estimate.
const PER_MONTH: Record<Frequency, number> = { Daily: 365 / 12, Weekly: 52 / 12, BiWeekly: 26 / 12, Monthly: 1, BiMonthly: 1 / 2, Quarterly: 1 / 3, Yearly: 1 / 12 }

// Rough monthly totals of what is active (the API has no such total). Always shown as an estimate.
export function monthlyEstimate(list: Recurring[]): { out: number; in: number } {
  const total = { out: 0, in: 0 }
  for (const r of list) {
    if (r.status !== 'Active') continue
    total[r.categoryType === 'Income' ? 'in' : 'out'] += Math.abs(r.amount) * PER_MONTH[r.frequency]
  }
  return total
}

export type RecurringFilter = 'all' | 'active' | 'count' | 'paused'
export const filterRecurring = (list: Recurring[], f: RecurringFilter): Recurring[] =>
  list.filter(r => f === 'all' || (f === 'active' && r.status === 'Active') || (f === 'paused' && r.status === 'Paused') || (f === 'count' && r.totalOccurrences != null))

// Date-only values are sent at noon UTC: the API stores them as instants and a midnight value would land on the previous day for users west of UTC.
// shortcut: reading shows the first 10 characters; a value created elsewhere at local midnight east of UTC would show a day early. Fix server-side.
export const toInstant = (day: string): string => `${day}T12:00:00Z`
export const recurringDay = (value: string | null): string => (value ?? '').slice(0, 10)

// Due today or earlier and still not registered.
export const isPending = (r: Recurring, now: string = today()): boolean => {
  const day = recurringDay(r.nextDate)
  return r.status === 'Active' && !!day && day <= now
}

// The movement form filled with what this item would register.
export const pendingPreset = (r: Recurring) => ({
  recurring: { id: r.id, nextDate: r.nextDate },
  prefill: { amount: Math.abs(r.amount).toFixed(2), accountId: String(r.accountId), categoryId: String(r.categoryId), date: recurringDay(r.nextDate), notes: r.description ?? '' },
  type: r.categoryType === 'Income' ? ('income' as const) : ('expense' as const),
})

export type EndMode = 'never' | 'count' | 'date'
export type RecurringForm = { name: string; amount: string; categoryId: string; accountId: string; frequency: Frequency; startDate: string; endMode: EndMode; count: string; endDate: string; notes: string }
export type RecurringErrors = Partial<Record<'name' | 'amount' | 'category' | 'account' | 'startDate' | 'count' | 'endDate', string>>
const DAY = /^\d{4}-\d{2}-\d{2}$/

export function validateRecurring(f: RecurringForm, editing: boolean): RecurringErrors {
  const e: RecurringErrors = {}
  if (!f.name.trim()) e.name = 'Escribe un nombre'
  const amount = parseMoney(f.amount)
  if (!amount) e.amount = f.amount.trim() ? 'Usa solo números, por ejemplo 15.00' : 'Escribe un monto'
  else if (Number(amount) <= 0) e.amount = 'El monto debe ser mayor que cero'
  if (!f.categoryId) e.category = 'Elige una categoría'
  if (!f.accountId) e.account = 'Elige una cuenta'
  if (!editing && !DAY.test(f.startDate)) e.startDate = 'Elige la fecha del primer cobro'
  if (f.endMode === 'count' && !(Number.isInteger(Number(f.count)) && Number(f.count) > 0)) e.count = 'Escribe cuántas cuotas son'
  if (f.endMode === 'date') {
    if (!DAY.test(f.endDate)) e.endDate = 'Elige la fecha del último cobro'
    else if (!editing && DAY.test(f.startDate) && f.endDate <= f.startDate) e.endDate = 'Debe ser después del primer cobro'
  }
  return e
}

// Same stepping as the API (RecurringTransactionMapper.AdvanceNextDate): each date from the previous one, clamped to the month's end.
const STEP: Record<Frequency, { days?: number; months?: number }> = { Daily: { days: 1 }, Weekly: { days: 7 }, BiWeekly: { days: 14 }, Monthly: { months: 1 }, BiMonthly: { months: 2 }, Quarterly: { months: 3 }, Yearly: { months: 12 } }
function advance(day: string, f: Frequency): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  const { days, months } = STEP[f]
  const last = months ? new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate() : 0
  const next = months ? Date.UTC(y, m - 1 + months, Math.min(d, last)) : Date.UTC(y, m - 1, d + days!)
  return new Date(next).toISOString().slice(0, 10)
}

export function nextDates(from: string, f: Frequency, { max = 5, until = '', left = Infinity }: { max?: number; until?: string; left?: number } = {}): string[] {
  const out: string[] = []
  if (!DAY.test(from)) return out
  for (let day = from; out.length < Math.min(max, left) && !(until && day > until); day = advance(day, f)) out.push(day)
  return out
}
