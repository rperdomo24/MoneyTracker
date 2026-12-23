import type { Goal } from './api/goals'
import { fdate } from './dates'
import { money, parseMoney } from './money'

export const GOAL_COLORS = ['#6366f1', '#0d9488', '#d97706', '#db2777', '#2563eb', '#16a34a', '#7c3aed', '#64748b'] as const

export type GoalFilter = 'open' | 'closed' | 'all'
export const filterGoals = (goals: Goal[], f: GoalFilter): Goal[] => goals.filter(g => f === 'all' || (f === 'closed') === g.isCompleted)

// The API sends date-only values as midnight; the first 10 characters are the day (no Date parsing, no time zones).
export const goalDay = (value: string | null): string => (value ?? '').slice(0, 10)

export function goalCaption(g: Goal): string {
  const reached = g.currentAmount >= g.targetAmount
  if (g.isCompleted) return reached ? 'Completada' : `Cerrada con ${g.progressPercent}%`
  if (reached) return 'Meta alcanzada'
  const day = goalDay(g.targetDate)
  if (!day) return `Faltan ${money(g.amountRemaining, { whole: true })}`
  const when = fdate(day, { day: 'numeric', month: 'short', year: 'numeric' })
  if (g.isOverdue) return `Venció el ${when} · faltan ${money(g.amountRemaining, { whole: true })}`
  return g.monthlyPaceNeeded ? `${money(g.monthlyPaceNeeded, { whole: true })} al mes hasta ${when}` : `Hasta ${when}`
}

export type GoalForm = { name: string; target: string; date: string; color: string; notes: string; day?: string; amount?: string }
export type GoalErrors = Partial<Record<'name' | 'target' | 'date' | 'day' | 'amount', string>>
const DAY = /^\d{4}-\d{2}-\d{2}$/

export function validateGoal(f: GoalForm): GoalErrors {
  const e: GoalErrors = {}
  if (!f.name.trim()) e.name = 'Escribe un nombre'
  const target = parseMoney(f.target)
  if (!target) e.target = f.target.trim() ? 'Usa solo números, por ejemplo 500.00' : 'Escribe el monto a juntar'
  else if (Number(target) <= 0) e.target = 'El monto debe ser mayor que cero'
  if (f.date && !DAY.test(f.date)) e.date = 'Elige una fecha válida'
  if (f.day && !(/^\d{1,2}$/.test(f.day) && Number(f.day) >= 1 && Number(f.day) <= 31)) e.day = 'Escribe un día del 1 al 31'
  if (f.amount?.trim() && !(Number(parseMoney(f.amount)) > 0)) e.amount = 'El monto debe ser mayor que cero'
  else if (f.amount?.trim() && !f.day) e.day = 'Elige el día del recordatorio'
  return e
}

export type ContributionErrors = Partial<Record<'amount' | 'date', string>>
export function validateContribution(amount: string, date: string): ContributionErrors {
  const e: ContributionErrors = {}
  const n = parseMoney(amount)
  if (!n) e.amount = amount.trim() ? 'Usa solo números, por ejemplo 25.00' : 'Escribe un monto'
  else if (Number(n) <= 0) e.amount = 'El monto debe ser mayor que cero'
  if (!DAY.test(date)) e.date = 'Elige una fecha válida'
  return e
}
