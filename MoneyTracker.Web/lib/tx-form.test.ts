import { describe, expect, it } from 'vitest'
import type { Category, Transaction } from './api/types'
import { amountNumber, emptyForm, formFromTransaction, isDirty, toTransactionBody, toTransferBody, validateForm, type FormState } from './tx-form'

const base = (p: Partial<FormState> = {}): FormState => ({ ...emptyForm('expense', '2026-12-21'), amount: '9.9', accountId: '1', categoryId: '5', ...p })
const food: Category = { id: 5, name: 'Comida', type: 'Expense', systemCategoryCode: null }

describe('validateForm', () => {
  it('accepts a complete expense', () => expect(validateForm(base())).toEqual({}))

  it('reports each missing piece in Spanish', () => {
    expect(validateForm(emptyForm('expense', '2026-12-21'))).toEqual({ amount: 'Escribe un monto', account: 'Elige una cuenta', category: 'Elige una categoría' })
    expect(validateForm(base({ amount: 'abc' })).amount).toMatch(/solo números/)
    expect(validateForm(base({ amount: '0' })).amount).toMatch(/mayor que cero/)
    expect(validateForm(base({ amount: '9'.repeat(14) })).amount).toMatch(/demasiado grande/)
    expect(validateForm(base({ date: '' })).date).toBe('Elige una fecha')
  })

  it('transfers need two different accounts and no category', () => {
    expect(validateForm(base({ type: 'transfer', categoryId: '', toAccountId: '' }))).toEqual({ toAccount: 'Elige la cuenta destino' })
    expect(validateForm(base({ type: 'transfer', categoryId: '', toAccountId: '1' }))).toEqual({ toAccount: 'Elige una cuenta destino distinta' })
    expect(validateForm(base({ type: 'transfer', categoryId: '', toAccountId: '2' }))).toEqual({})
  })
})

describe('request bodies', () => {
  it('sends the amount as an exact JSON number', () => {
    expect(amountNumber('9.90')).toBe(9.9)
    expect(JSON.stringify({ a: amountNumber('19.99') })).toBe('{"a":19.99}')
    expect(JSON.stringify({ a: amountNumber('1,234.50') })).toBe('{"a":1234.5}')
    expect(JSON.stringify({ a: amountNumber('0.10') })).toBe('{"a":0.1}')
  })

  it('builds a new expense: name from merchant, midnight date, positive amount', () => {
    const b = toTransactionBody(base({ merchant: ' Super ', notes: ' nota ' }), { merchantId: 7, category: food })
    expect(b).toMatchObject({ name: 'Super', amount: 9.9, categoryId: 5, accountId: 1, merchantId: 7, description: 'nota', date: '2026-12-21T00:00:00', status: 'Completed' })
    expect(b.id).toBeUndefined()
  })

  it('falls back to the category name and caps the name at 100 chars', () => {
    expect(toTransactionBody(base(), { merchantId: null, category: food }).name).toBe('Comida')
    expect(toTransactionBody(base({ merchant: 'x'.repeat(150) }), { merchantId: null, category: food }).name).toHaveLength(100)
  })

  it('edit keeps id, original time and the category (the API needs it to derive the sign)', () => {
    const original: Transaction = { id: 42, date: '2026-12-21T13:10:00', amount: 1500, categoryId: 9, accountId: 1, status: 'Pending', isSystemGenerated: false, description: '' }
    const income: Category = { id: 9, name: 'Salario', type: 'Income' }
    const same = toTransactionBody(base({ categoryId: '9' }), { merchantId: null, category: income, original })
    expect(same).toMatchObject({ id: 42, date: '2026-12-21T13:10:00', status: 'Pending', category: { type: 'Income' } })
    expect(toTransactionBody(base({ categoryId: '9', date: '2026-12-22' }), { merchantId: null, category: income, original }).date).toBe('2026-12-22T00:00:00')
  })

  it('builds a transfer', () => {
    expect(toTransferBody(base({ type: 'transfer', toAccountId: '2', notes: 'renta' }))).toEqual({ fromAccountId: 1, toAccountId: 2, amount: 9.9, date: '2026-12-21T00:00:00', description: 'renta' })
  })
})

describe('edit prefill and dirty tracking', () => {
  it('prefills from a transaction using its absolute amount', () => {
    const t: Transaction = { id: 1, date: '2026-12-20T09:00:00', amount: -8.25, accountId: 3, categoryId: 4, merchantName: 'Puma', description: 'gas' }
    expect(formFromTransaction(t, 'expense')).toEqual({ type: 'expense', amount: '8.25', accountId: '3', toAccountId: '', categoryId: '4', merchant: 'Puma', date: '2026-12-20', notes: 'gas', title: '' })
  })

  it('keeps a written description apart from the name filled from merchant or category', () => {
    const t: Transaction = { id: 1, date: '2026-12-20T09:00:00', amount: -8, accountId: 3, categoryId: 4, merchantName: 'Puma', name: 'Puma' }
    expect(formFromTransaction(t, 'expense').title).toBe('')
    expect(formFromTransaction({ ...t, name: 'Viaje al puerto' }, 'expense').title).toBe('Viaje al puerto')
    const body = (title: string) => toTransactionBody(base({ title, merchant: 'Puma' }), { merchantId: 1 }).name
    expect(body('Viaje al puerto')).toBe('Viaje al puerto')
    expect(body('')).toBe('Puma')
  })

  it('detects changes', () => {
    expect(isDirty(base(), base())).toBe(false)
    expect(isDirty(base(), base({ notes: 'x' }))).toBe(true)
  })
})
