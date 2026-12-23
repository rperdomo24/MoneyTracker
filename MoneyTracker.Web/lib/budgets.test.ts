import { describe, expect, it } from 'vitest'
import type { BudgetUsage } from './api/budgets'
import { monthLabel, perDay, periodRange, shiftMonth, budgetView, stateOf, summarize, timeElapsed, unbudgeted, visibleBudgets } from './budgets'

const row = (over: { id?: number; categoryId?: number; amount?: number; used?: number; type?: 'Expense' | 'Income'; parentId?: number | null; includeChildren?: boolean; paycheck?: 'Both' | 'FirstOnly' | 'SecondOnly' }): BudgetUsage => ({
  budget: { id: over.id ?? 1, categoryId: over.categoryId ?? 1, year: 2026, month: 12, amount: over.amount ?? 100, includeChildren: over.includeChildren ?? false, rolloverEnabled: false, rolloverMode: 'None', paycheckPeriod: over.paycheck ?? 'Both' },
  category: { id: over.categoryId ?? 1, name: 'Cat', type: over.type ?? 'Expense', parentId: over.parentId ?? null },
  used: over.used ?? 0, directUsed: over.used ?? 0, remaining: 0, progressPercent: 0, hasChildren: false,
})

describe('periodRange', () => {
  it('splits the month like the API does', () => {
    expect(periodRange(2026, 12, 0)).toEqual(['2026-12-01', '2026-12-31'])
    expect(periodRange(2026, 12, 1)).toEqual(['2026-12-01', '2026-12-15'])
    expect(periodRange(2026, 2, 2)).toEqual(['2026-02-16', '2026-02-28'])
  })
})

describe('timeElapsed', () => {
  it('is 0 before the period, 1 after it and proportional inside', () => {
    const r = periodRange(2026, 12, 1)
    expect(timeElapsed(r, '2026-11-30')).toBe(0)
    expect(timeElapsed(r, '2026-12-16')).toBe(1)
    expect(timeElapsed(r, '2026-12-03')).toBeCloseTo(3 / 15)
  })
})

describe('months', () => {
  it('shifts across year boundaries and names the month in Spanish', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 })
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 })
    expect(monthLabel(2026, 12)).toBe('Diciembre de 2026')
  })
})

describe('visibleBudgets', () => {
  const rows = [row({ id: 0, categoryId: 9 }), row({ id: 1, categoryId: 1 }), row({ id: 2, categoryId: 2, paycheck: 'FirstOnly' }), row({ id: 3, categoryId: 3, paycheck: 'SecondOnly' })]
  it('drops categories without a budget and, in a fortnight, the other fortnight', () => {
    expect(visibleBudgets(rows, 0).map(r => r.budget.id)).toEqual([1, 2, 3])
    expect(visibleBudgets(rows, 1).map(r => r.budget.id)).toEqual([1, 2])
    expect(visibleBudgets(rows, 2).map(r => r.budget.id)).toEqual([1, 3])
  })
  it('counts a monthly budget as half in a fortnight', () => {
    const [half] = visibleBudgets([row({ amount: 101, used: 20 })], 1)
    expect(half).toMatchObject({ halved: true, remaining: 30.5, budget: { amount: 50.5 } })
  })
})

describe('summarize', () => {
  it('adds expense budgets only, and never counts a child twice when its parent covers it', () => {
    const rows = [
      row({ categoryId: 1, amount: 300, used: 120, includeChildren: true }),
      row({ id: 2, categoryId: 2, parentId: 1, amount: 100, used: 50 }),
      row({ id: 3, categoryId: 3, amount: 200, used: 80 }),
      row({ id: 4, categoryId: 4, amount: 1000, used: 900, type: 'Income' }),
    ]
    expect(summarize(rows)).toEqual({ budgeted: 500, used: 200, remaining: 300, ratio: 0.4 })
  })
  it('has a zero ratio without budgets', () => {
    expect(summarize([]).ratio).toBe(0)
  })
})

describe('stateOf', () => {
  it('labels expenses by how much is used', () => {
    expect(stateOf(row({ used: 50 })).label).toBe('En curso')
    expect(stateOf(row({ used: 80 }))).toMatchObject({ label: 'Cerca del límite', tone: 'warn' })
    expect(stateOf(row({ used: 100 }))).toMatchObject({ label: 'Al límite', tone: 'warn' })
    expect(stateOf(row({ used: 100.01 }))).toMatchObject({ label: 'Excedido', tone: 'neg' })
  })
  it('warns from the share the user chose', () => {
    expect(stateOf(row({ used: 75 }), 0.7).label).toBe('Cerca del límite')
    expect(stateOf(row({ used: 85 }), 0.9).label).toBe('En curso')
  })
  it('treats income as good when reached and spending on a zero budget as over', () => {
    expect(stateOf(row({ used: 120, type: 'Income' }))).toMatchObject({ label: 'Superado', tone: 'pos' })
    expect(stateOf(row({ amount: 0, used: 5 })).label).toBe('Excedido')
  })
})

describe('perDay', () => {
  const range = ['2026-12-01', '2026-12-31'] as const
  it('divides what is left over the days remaining, counting today', () => {
    expect(perDay(310, range, '2026-12-22')).toBe(310 / 10)
  })
  it('is null when nothing is left or the period is not running', () => {
    expect(perDay(0, range, '2026-12-22')).toBeNull()
    expect(perDay(50, range, '2027-01-02')).toBeNull()
    expect(perDay(50, range, '2026-11-30')).toBeNull()
  })
})

describe('unbudgeted', () => {
  const row = (id: number, catId: number, name: string, parentId: number | null = null, includeChildren = false) =>
    ({ budget: { id, categoryId: catId, includeChildren }, category: { id: catId, name, parentId } }) as unknown as BudgetUsage
  it('lists spent categories without a budget, biggest first, skipping ones a parent budget covers', () => {
    const rows = [row(1, 1, 'Comida'), row(2, 2, 'Hogar', null, true), row(0, 3, 'Luz', 2), row(0, 4, 'Ocio')]
    const spent = [{ categoryName: 'Comida', totalSpent: 100 }, { categoryName: 'Luz', totalSpent: 40 }, { categoryName: 'Ocio', totalSpent: 25 }, { categoryName: 'Taxi', totalSpent: 60 }, { categoryName: 'Cero', totalSpent: 0 }]
    expect(unbudgeted(spent, rows).map(s => s.categoryName)).toEqual(['Taxi', 'Ocio'])
  })
})

describe('budgetView', () => {
  const r = (id: number, name: string, amount: number, used: number, paycheckPeriod: string) =>
    ({ budget: { id, categoryId: id, amount, paycheckPeriod, includeChildren: false }, category: { id, name, type: 'Expense', parentId: null, color: '#111' }, used }) as unknown as BudgetUsage
  const all = [r(1, 'Comida', 300, 120, 'FirstOnly'), r(2, 'Taxi', 100, 130, 'FirstOnly'), r(3, 'Renta', 500, 500, 'SecondOnly'), r(4, 'Luz', 80, 10, 'Both')]

  it('takes that fortnight budgets plus half of the monthly ones, sorted by spending', () => {
    const v = budgetView(all, 1, '2026-12-10')!
    expect(v.rows.map(x => x.name)).toEqual(['Taxi', 'Comida', 'Luz'])
    expect([v.budgeted, v.used, v.left]).toEqual([440, 260, 180])
    expect(v.daysLeft).toBe(6)
    expect(v.time).toBeCloseTo(10 / 15)
  })
  it('is null when the fortnight has no budgets', () => {
    expect(budgetView([r(1, 'Comida', 300, 120, 'FirstOnly')], 2, '2026-12-20')).toBeNull()
  })
})
