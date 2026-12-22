import { describe, expect, it } from 'vitest'
import type { Account } from './api/types'
import { groupAccounts, initialBalance, toBody, typeName, validateAccount, type AccountForm } from './accounts'

const f = (over: Partial<AccountForm> = {}): AccountForm => ({ name: 'Banco', type: 'Checking', bank: '', cardName: '', balance: '', limit: '', cut: '', pay: '', rate: '', notes: '', ...over })
const card = (over: Partial<AccountForm> = {}) => f({ type: 'Credit', limit: '1000', ...over })
const extra = { color: '#6366f1', icon: 'CreditCard' as const, includeInNetWorth: true, isHidden: false }

describe('validateAccount', () => {
  it('accepts a plain account', () => expect(validateAccount(f(), true)).toEqual({}))
  it('asks for a name and a valid initial balance only when creating', () => {
    expect(validateAccount(f({ name: ' ', balance: 'abc' }), true)).toEqual({ name: 'Escribe un nombre', balance: 'Usa solo números, por ejemplo 100.00' })
    expect(validateAccount(f({ balance: 'abc' }), false)).toEqual({})
  })
  it('needs a limit for cards and checks the days and the rate', () => {
    expect(validateAccount(card({ limit: '' }), true).limit).toBe('Escribe el límite de la tarjeta')
    expect(validateAccount(card({ limit: '0' }), true).limit).toMatch(/mayor que cero/)
    expect(validateAccount(card({ cut: '32', pay: '0', rate: '201' }), true)).toEqual({ cut: 'Un día del 1 al 31', pay: 'Un día del 1 al 31', rate: 'Un porcentaje entre 0 y 200' })
    expect(validateAccount(card({ cut: '15', pay: '5', rate: '24.5' }), true)).toEqual({})
  })
  it('ignores card fields on other accounts', () => expect(validateAccount(f({ cut: '99', rate: '999' }), true)).toEqual({}))
})

describe('balances and body', () => {
  it('stores card debt as a negative opening balance', () => {
    expect(initialBalance(card({ balance: '250.50' }))).toBe(-250.5)
    expect(initialBalance(f({ balance: '100' }))).toBe(100)
    expect(initialBalance(f())).toBe(0)
  })
  it('builds the body keeping what the form does not edit', () => {
    const base: Account = { id: 4, name: 'Vieja', currentBalance: 55, availableCredit: 10, type: 'Credit' }
    const b = toBody(card({ name: ' Visa ', cardName: 'Oro', cut: '15', pay: '5', rate: '24.5', limit: '1,500.00' }), base, extra)
    expect(b).toMatchObject({ id: 4, name: 'Visa', type: 'Credit', cardDisplayName: 'Oro', creditLimit: 1500, cutDay: 15, paymentDay: 5, annualInterestRate: 24.5, color: '#6366f1', currentBalance: 55 })
  })
  it('clears card fields on a non-card account', () => {
    expect(toBody(f({ cut: '15', limit: '500', cardName: 'x', rate: '3' }), undefined, extra)).toMatchObject({ creditLimit: 0, cutDay: null, paymentDay: null, annualInterestRate: null, cardDisplayName: null })
  })
})

describe('groups and names', () => {
  it('splits cards, accounts and hidden', () => {
    const list: Account[] = [{ id: 1, name: 'A', type: 'Credit' }, { id: 2, name: 'B', type: 'Cash' }, { id: 3, name: 'C', type: 'Bank', isHidden: true }, { id: 4, name: 'D', type: 'Credit', isHidden: true }]
    const g = groupAccounts(list)
    expect(g.cards.map(a => a.id)).toEqual([1])
    expect(g.accounts.map(a => a.id)).toEqual([2])
    expect(g.hidden.map(a => a.id)).toEqual([3, 4])
  })
  it('names types in Spanish', () => expect(typeName('Savings')).toBe('Ahorros'))
})
