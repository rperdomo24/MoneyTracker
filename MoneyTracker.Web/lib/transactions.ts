import { systemName } from './system-names'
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
export const txTitle = (t: Transaction): string => systemName(t.merchantName || t.name || t.category?.name || 'Movimiento')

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

export const isOutgoing = (t: Transaction): boolean => t.transferType === 'Outgoing' || (t.transferType !== 'Incoming' && (t.amount ?? 0) < 0)

// Day header totals: transfers and adjustments never count. Summed in cents so 0.1 + 0.2 stays 0.30.
export function dayTotals(items: Transaction[]): { expense: number; income: number } {
  let expense = 0
  let income = 0
  for (const t of items) {
    const k = kindOf(t)
    const cents = Math.round(Math.abs(t.amount ?? 0) * 100)
    if (k === 'expense') expense += cents
    else if (k === 'income') income += cents
  }
  return { expense: expense / 100, income: income / 100 }
}

// "Cuenta A → Cuenta B" when the other leg is in the same list; otherwise only the side this row shows.
export function transferLabel(t: Transaction, byId: ReadonlyMap<number, Transaction>): string {
  const own = t.account?.name ?? 'Cuenta'
  const other = t.transferPairId ? byId.get(t.transferPairId)?.account?.name : undefined
  if (!other) return isOutgoing(t) ? `Desde ${own}` : `Hacia ${own}`
  return isOutgoing(t) ? `${own} → ${other}` : `${other} → ${own}`
}

// Newest first by calendar day, then by when it was registered. The time of day is not comparable between rows:
// manual entries are saved at local midnight while imports keep their real time.
export const byRecency = (a: Transaction, b: Transaction): number =>
  txDay(b).localeCompare(txDay(a)) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || (b.id ?? 0) - (a.id ?? 0)

// One row per transfer: when both legs are in the list the incoming one is hidden (the label already says "A → B").
// A leg whose pair is not in the list (an account filter, a cut-off) stays, so nothing disappears.
export function collapseTransfers(txs: Transaction[]): Transaction[] {
  const byId = new Map(txs.map(t => [t.id!, t] as const))
  return txs.filter(t => {
    if (kindOf(t) !== 'transfer' || !t.transferPairId || isOutgoing(t)) return true
    const pair = byId.get(t.transferPairId)
    return !pair || !isOutgoing(pair)
  })
}
