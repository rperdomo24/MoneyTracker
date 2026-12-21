import type { AmountType } from '@/components/ui'
import type { Transaction } from './api/types'

// Adjustments and opening balances are not income/expense: they never count toward totals.
const ADJUSTMENT_PREFIXES = ['BALANCE_ADJUSTMENT', 'INITIAL_BALANCE']

export function kindOf(t: Transaction): AmountType {
  const code = t.category?.systemCategoryCode ?? ''
  if (ADJUSTMENT_PREFIXES.some(p => code.startsWith(p))) return 'adjustment'
  if (t.transactionType === 'Transfer' || t.transactionType === 'CreditPayment' || t.category?.type === 'Transfer') return 'transfer'
  return t.category?.type === 'Income' ? 'income' : 'expense'
}

// The API already returns local wall-clock time ("2026-12-21T14:30:00"): slice it, never parse it with Date.
export const txDay = (t: Transaction): string => (t.date ?? '').slice(0, 10)
export const txTime = (t: Transaction): string => (t.date ?? '').slice(11, 16)
export const txTitle = (t: Transaction): string => t.merchantName || t.name || t.category?.name || 'Movimiento'

export type DayGroup = { day: string; items: Transaction[] }

// Keeps the API's order (newest first) and groups consecutive rows of the same day.
export function groupByDay(txs: Transaction[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const t of txs) {
    const day = txDay(t)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.items.push(t)
    else groups.push({ day, items: [t] })
  }
  return groups
}
