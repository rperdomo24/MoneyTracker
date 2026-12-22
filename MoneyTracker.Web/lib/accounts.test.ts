import { describe, expect, it } from 'vitest'
import type { Account } from './api/types'
import { cardSkin, creditUse, defaultColor, groupAccounts, initialBalance, nextPayment, panelGroups, toBody, typeName, validateAccount, type AccountForm } from './accounts'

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

describe('card visuals', () => {
  it('builds a gradient from the account color and falls back to the brand', () => {
    expect(cardSkin('#1d3fd1')).toBe('linear-gradient(135deg, #1d3fd1, color-mix(in srgb, #1d3fd1 70%, white))')
    expect(cardSkin(null)).toContain('rgb(var(--brand))')
    expect(defaultColor('Cash')).toBe('#0d9488')
  })
  it('finds the next payment day', () => {
    expect(nextPayment({ cutDay: 15, paymentDay: 5 }, '2026-12-10')).toBe('2027-01-05')
    expect(nextPayment({ cutDay: null, paymentDay: 18 }, '2026-12-10')).toBe('2026-12-18')
    expect(nextPayment({ cutDay: null, paymentDay: 5 }, '2026-12-10')).toBe('2027-01-05')
    expect(nextPayment({ cutDay: null, paymentDay: 31 }, '2026-02-10')).toBe('2026-02-28')
    expect(nextPayment({ cutDay: 15, paymentDay: null }, '2026-12-10')).toBeNull()
  })
  it('measures credit use', () => {
    expect(creditUse({ currentBalance: -250, creditLimit: 1000 })).toBe(0.25)
    expect(creditUse({ currentBalance: 50, creditLimit: 1000 })).toBe(0)
    expect(creditUse({ currentBalance: -50, creditLimit: 0 })).toBe(0)
  })
})

describe('panelGroups', () => {
  const list: Account[] = [
    { id: 1, name: 'Visa', type: 'Credit', currentBalance: -300, includeInNetWorth: true },
    { id: 2, name: 'Corriente', type: 'Checking', currentBalance: 1000, includeInNetWorth: true },
    { id: 3, name: 'Efectivo', type: 'Cash', currentBalance: 50, includeInNetWorth: false },
    { id: 4, name: 'Fondo', type: 'Investment', currentBalance: 500, includeInNetWorth: true },
    { id: 5, name: 'Vieja', type: 'Bank', currentBalance: 9, includeInNetWorth: true, isHidden: true },
  ]
  it('groups banks and cash, investments and cards; subtotal counts only included accounts', () => {
    const g = panelGroups(list, 'all')
    expect(g.map(x => [x.title, x.list.map(a => a.id), x.subtotal])).toEqual([['Bancos y efectivo', [2, 3], 1000], ['Inversiones', [4], 500], ['Tarjetas', [1], -300]])
  })
  it('filters assets and debts', () => {
    expect(panelGroups(list, 'owe').map(x => x.title)).toEqual(['Tarjetas'])
    expect(panelGroups(list, 'have').flatMap(x => x.list.map(a => a.id))).toEqual([2, 3, 4])
  })
})
