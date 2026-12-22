import { describe, expect, it } from 'vitest'
import type { Transaction } from './api/types'
import { byRecency, collapseTransfers, dayTotals, groupByDay, kindOf, transferLabel, txDay, txTime, txTitle } from './transactions'

const tx = (p: Partial<Transaction> & { code?: string; catType?: 'Income' | 'Expense' | 'Transfer' }): Transaction => ({
  id: 1, name: 'Compra', date: '2026-12-21T14:30:00', amount: -5,
  category: { id: 1, name: 'Comida', type: p.catType ?? 'Expense', systemCategoryCode: p.code ?? null },
  ...p,
})

describe('kindOf', () => {
  it('classifies by category and system code', () => {
    expect(kindOf(tx({ catType: 'Income' }))).toBe('income')
    expect(kindOf(tx({}))).toBe('expense')
    expect(kindOf(tx({ transactionType: 'Transfer', catType: 'Transfer', code: 'TRANSFER_OUT' }))).toBe('transfer')
    expect(kindOf(tx({ transactionType: 'CreditPayment', code: 'CREDIT_PAYMENT' }))).toBe('transfer')
    expect(kindOf(tx({ code: 'BALANCE_ADJUSTMENT_INCOME', catType: 'Income' }))).toBe('adjustment')
    expect(kindOf(tx({ code: 'INITIAL_BALANCE_EXPENSE' }))).toBe('adjustment')
  })
})

describe('date and title helpers', () => {
  it('slices local wall-clock text without parsing it', () => {
    const t = tx({ date: '2026-12-31T23:59:00' })
    expect(txDay(t)).toBe('2026-12-31')
    expect(txTime(t)).toBe('23:59')
  })

  it('prefers merchant, then name, then category', () => {
    expect(txTitle(tx({ merchantName: 'Super' }))).toBe('Super')
    expect(txTitle(tx({ merchantName: null }))).toBe('Compra')
    expect(txTitle(tx({ merchantName: null, name: '' }))).toBe('Comida')
  })

  it('groups consecutive rows by day keeping order', () => {
    const g = groupByDay([tx({ id: 1, date: '2026-12-21T10:00:00' }), tx({ id: 2, date: '2026-12-21T09:00:00' }), tx({ id: 3, date: '2026-12-20T09:00:00' })])
    expect(g.map(x => [x.day, x.items.map(i => i.id)])).toEqual([['2026-12-21', [1, 2]], ['2026-12-20', [3]]])
  })
})

describe('dayTotals and transferLabel', () => {
  const tx = (over: Partial<Transaction>): Transaction => ({ id: 1, amount: 1, category: { type: 'Expense' }, ...over })
  it('sums expenses and income in cents and ignores transfers and adjustments', () => {
    const items = [tx({ amount: -0.1 }), tx({ id: 2, amount: -0.2 }), tx({ id: 3, amount: 5, category: { type: 'Income' } }), tx({ id: 4, amount: 9, transactionType: 'Transfer' }), tx({ id: 5, amount: 7, category: { type: 'Expense', systemCategoryCode: 'BALANCE_ADJUSTMENT_UP' } })]
    expect(dayTotals(items)).toEqual({ expense: 0.3, income: 5 })
    expect(dayTotals([])).toEqual({ expense: 0, income: 0 })
  })
  it('names the transfer from the other leg when it is in the list', () => {
    const out = tx({ id: 10, transactionType: 'Transfer', transferType: 'Outgoing', transferPairId: 11, account: { name: 'Corriente' } })
    const inn = tx({ id: 11, transactionType: 'Transfer', transferType: 'Incoming', transferPairId: 10, account: { name: 'Visa' } })
    const byId = new Map([[10, out], [11, inn]])
    expect(transferLabel(out, byId)).toBe('Corriente → Visa')
    expect(transferLabel(inn, byId)).toBe('Corriente → Visa')
    expect(transferLabel(out, new Map())).toBe('Desde Corriente')
    expect(transferLabel(inn, new Map())).toBe('Hacia Visa')
  })
})

describe('byRecency', () => {
  it('orders by day, then registration, ignoring the time of day', () => {
    const imported = tx({ id: 1, name: 'Importada', date: '2026-12-21T10:38:45', createdAt: '2026-12-21T10:40:00' })
    const manual = tx({ id: 2, name: 'Manual', date: '2026-12-21T00:00:00', createdAt: '2026-12-21T11:00:00' })
    const older = tx({ id: 3, name: 'Ayer', date: '2026-12-20T23:00:00', createdAt: '2026-12-20T23:05:00' })
    expect([older, imported, manual].sort(byRecency).map(t => t.name)).toEqual(['Manual', 'Importada', 'Ayer'])
  })
})

describe('collapseTransfers', () => {
  const out = (id: number, pair: number) => tx({ id, name: 'Salida', amount: -50, transferPairId: pair, catType: 'Transfer', transferType: 'Outgoing' })
  const inn = (id: number, pair: number) => tx({ id, name: 'Entrada', amount: 50, transferPairId: pair, catType: 'Transfer', transferType: 'Incoming' })

  it('keeps the outgoing leg and hides the incoming one when both are listed', () => {
    const list = [inn(2, 1), tx({ id: 3, name: 'Compra' }), out(1, 2)]
    expect(collapseTransfers(list).map(t => t.id)).toEqual([3, 1])
  })
  it('keeps a leg whose pair is not in the list, and plain movements', () => {
    const list = [inn(2, 1), tx({ id: 3, name: 'Compra' })]
    expect(collapseTransfers(list).map(t => t.id)).toEqual([2, 3])
  })
  it('does not hide an incoming leg paired with another incoming one', () => {
    expect(collapseTransfers([inn(2, 4), inn(4, 2)]).map(t => t.id)).toEqual([2, 4])
  })
})
