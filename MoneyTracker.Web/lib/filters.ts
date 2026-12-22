import type { TimePeriod, TransactionFilter } from './api/types'

// Movimientos filters live in the query string so they can be shared and survive reloads.
export type KindFilter = '' | 'income' | 'expense' | 'transfer'
export type Filters = { period: TimePeriod; from: string; to: string; acc: number[]; cat: number[]; kind: KindFilter; q: string }

export const PERIODS: readonly (readonly [TimePeriod, string])[] = [
  ['ThisMonth', 'Este mes'], ['LastMonth', 'Mes pasado'], ['Last30Days', '30 días'], ['Last90Days', '90 días'], ['ThisYear', 'Este año'], ['AllTime', 'Todo'], ['Custom', 'Rango'],
]
const PERIOD_KEYS = new Set<string>(PERIODS.map(p => p[0]))
const KIND_TO_API = { income: 'Income', expense: 'Expense', transfer: 'Transfer' } as const
const DAY = /^\d{4}-\d{2}-\d{2}$/
const ids = (v: string | null) => (v ?? '').split(',').map(Number).filter(n => Number.isInteger(n) && n > 0)

export function parseFilters(p: URLSearchParams): Filters {
  const period = p.get('period') ?? ''
  const kind = p.get('kind')
  const from = p.get('from') ?? ''
  const to = p.get('to') ?? ''
  return {
    period: (PERIOD_KEYS.has(period) ? period : 'ThisMonth') as TimePeriod,
    from: DAY.test(from) ? from : '',
    to: DAY.test(to) ? to : '',
    acc: ids(p.get('acc')),
    cat: ids(p.get('cat')),
    kind: kind === 'income' || kind === 'expense' || kind === 'transfer' ? kind : '',
    q: p.get('q') ?? '',
  }
}

// Only non-default values are written, so the default view has a clean URL.
export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.period !== 'ThisMonth') p.set('period', f.period)
  if (f.period === 'Custom') { if (f.from) p.set('from', f.from); if (f.to) p.set('to', f.to) }
  if (f.acc.length) p.set('acc', f.acc.join(','))
  if (f.cat.length) p.set('cat', f.cat.join(','))
  if (f.kind) p.set('kind', f.kind)
  if (f.q.trim()) p.set('q', f.q.trim())
  return p
}

export function toApiFilter(f: Filters): TransactionFilter {
  return {
    timePeriod: f.period,
    // Date-only strings go as typed: the API resolves them in the user's own timezone.
    fromDate: f.period === 'Custom' && f.from ? f.from : null,
    toDate: f.period === 'Custom' && f.to ? f.to : null,
    accountIds: f.acc,
    categoryIds: f.cat,
    types: f.kind ? [KIND_TO_API[f.kind]] : [],
    searchText: f.q.trim(),
  }
}
