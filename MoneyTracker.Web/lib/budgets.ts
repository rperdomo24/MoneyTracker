import { dateKey, daysBetween, type DateKey } from './dates'
import type { BudgetUsage } from './api/budgets'

// 0 = whole month, 1 = days 1-15, 2 = day 16 to the end (same split the API uses for `halfMonth`).
export type Half = 0 | 1 | 2

export function periodRange(year: number, month: number, half: Half): [DateKey, DateKey] {
  const last = new Date(year, month, 0).getDate()
  const [from, to] = half === 1 ? [1, 15] : half === 2 ? [16, last] : [1, last]
  return [dateKey(new Date(year, month - 1, from)), dateKey(new Date(year, month - 1, to))]
}

// Share of the period already gone (0..1): where the "time" marker sits on a budget bar.
export function timeElapsed(range: readonly [DateKey, DateKey], now: DateKey): number {
  const total = daysBetween(range[0], range[1]) + 1
  return Math.min(1, Math.max(0, (daysBetween(range[0], now) + 1) / total))
}

export const shiftMonth = (year: number, month: number, delta: number): { year: number; month: number } => {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export const monthLabel = (year: number, month: number): string => {
  const text = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// The monthly endpoint returns every category; a row has a budget only when its id is set.
// A fortnight view lists its own budgets plus half of each monthly one, against that fortnight's spending.
export function visibleBudgets(rows: BudgetUsage[], half: Half): BudgetUsage[] {
  const budgeted = rows.filter(r => r.budget.id > 0)
  if (!half) return budgeted
  const want = half === 1 ? 'FirstOnly' : 'SecondOnly'
  return budgeted.flatMap(r => {
    if (r.budget.paycheckPeriod === want) return [r]
    if (r.budget.paycheckPeriod !== 'Both') return []
    const amount = Math.round(r.budget.amount * 50) / 100
    return [{ ...r, budget: { ...r.budget, amount }, remaining: amount - r.used, halved: true }]
  })
}

// A child that a parent budget already covers (includeChildren) must not be added to the totals twice.
export function countedExpenses(rows: BudgetUsage[]): BudgetUsage[] {
  const covering = new Set(rows.filter(r => r.budget.includeChildren).map(r => r.budget.categoryId))
  return rows.filter(r => r.category.type !== 'Income' && !(r.category.parentId != null && covering.has(r.category.parentId)))
}

export type Summary = { budgeted: number; used: number; remaining: number; ratio: number }
export function summarize(rows: BudgetUsage[]): Summary {
  const list = countedExpenses(rows)
  const budgeted = list.reduce((s, r) => s + r.budget.amount, 0)
  const used = list.reduce((s, r) => s + r.used, 0)
  return { budgeted, used, remaining: budgeted - used, ratio: budgeted > 0 ? used / budgeted : 0 }
}

export type BudgetState = { label: string; tone: 'brand' | 'warn' | 'neg' | 'pos'; ratio: number }
// `near` is the share of the budget from which it warns (the user's preference).
export function stateOf(r: BudgetUsage, near = 0.8): BudgetState {
  const ratio = r.budget.amount > 0 ? r.used / r.budget.amount : r.used > 0 ? 1 : 0
  if (r.category.type === 'Income') return ratio >= 1 ? { label: 'Superado', tone: 'pos', ratio } : { label: 'En curso', tone: 'brand', ratio }
  // Compared in cents: spending exactly the budget is not "over".
  if (r.budget.amount > 0 && Math.round(r.used * 100) === Math.round(r.budget.amount * 100)) return { label: 'Al límite', tone: 'warn', ratio: 1 }
  if (ratio >= 1) return { label: 'Excedido', tone: 'neg', ratio }
  if (ratio >= near) return { label: 'Cerca del límite', tone: 'warn', ratio }
  return { label: 'En curso', tone: 'brand', ratio }
}

// What can still be spent per day until the period ends; null when the period is over/not started or nothing is left.
export function perDay(remaining: number, range: readonly [DateKey, DateKey], now: DateKey): number | null {
  if (remaining <= 0 || now < range[0] || now > range[1]) return null
  return remaining / (daysBetween(now, range[1]) + 1)
}

// Expense categories with spending this month and no budget of their own (nor a parent budget that includes them).
export function unbudgeted(spent: readonly { categoryName: string; totalSpent: number }[], rows: BudgetUsage[]): { categoryName: string; totalSpent: number }[] {
  const names = new Set(rows.filter(r => r.budget.id > 0).map(r => r.category.name))
  const covered = new Set(rows.filter(r => r.budget.id > 0 && r.budget.includeChildren).flatMap(r => rows.filter(c => c.category.parentId === r.category.id).map(c => c.category.name)))
  return spent.filter(s => s.totalSpent !== 0 && !names.has(s.categoryName) && !covered.has(s.categoryName)).sort((a, b) => Math.abs(b.totalSpent) - Math.abs(a.totalSpent))
}

export type CardRow = { name: string; color: string | null; used: number; budget: number }
export type CardView = { budgeted: number; used: number; left: number; time: number; daysLeft: number; rows: CardRow[] }

// The month's or current fortnight's budgets as the Inicio card shows them (same rows as Planear); null when there are none.
export function budgetView(all: BudgetUsage[], h: Half, now: DateKey): CardView | null {
  const [y, m] = now.split('-').map(Number) as [number, number]
  const range = periodRange(y, m, h)
  const rows = countedExpenses(visibleBudgets(all, h))
  if (!rows.length) return null
  const s = summarize(rows)
  return {
    budgeted: s.budgeted, used: s.used, left: s.remaining, time: timeElapsed(range, now), daysLeft: Math.max(0, daysBetween(now, range[1]) + 1),
    rows: [...rows].sort((a, b) => b.used - a.used).map(r => ({ name: r.category.name ?? '', color: r.category.color ?? null, used: r.used, budget: r.budget.amount })),
  }
}
