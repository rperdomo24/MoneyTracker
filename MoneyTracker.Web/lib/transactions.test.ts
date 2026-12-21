import { describe, expect, it } from 'vitest'
import type { Transaction } from './api/types'
import { groupByDay, kindOf, txDay, txTime, txTitle } from './transactions'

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
