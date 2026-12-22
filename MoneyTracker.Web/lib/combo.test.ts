import { describe, expect, it } from 'vitest'
import type { Account, Category, Transaction } from './api/types'
import { accountOptions, categoryOptions, chipLabel, countByAccount, countByCategory } from './combo'

const cat = (id: number, name: string, p: Partial<Category> = {}): Category => ({ id, name, type: 'Expense', isHidden: false, isSystem: false, ...p })
const cats = [cat(1, 'Comida'), cat(2, 'Café', { parentId: 1 }), cat(3, 'Salario', { type: 'Income' }), cat(4, 'Oculta', { isHidden: true }), cat(5, 'Transferencia', { type: 'Transfer', isSystem: true })]
const acc = (id: number, name: string, p: Partial<Account> = {}): Account => ({ id, name, type: 'Checking', currentBalance: 10, isHidden: false, ...p })

describe('categoryOptions', () => {
  it('groups expenses and income, puts children under their parent and skips hidden/system ones', () => {
    const o = categoryOptions(cats)
    expect(o.map(i => [i.label, i.group, !!i.indent])).toEqual([['Comida', 'Gastos', false], ['Café', 'Gastos', true], ['Salario', 'Ingresos', false]])
    expect(o[1]!.parent).toBe('Comida')
  })
  it('only carries counts when given', () => {
    expect(categoryOptions(cats)[0]!.count).toBeUndefined()
    expect(categoryOptions(cats, new Map([[1, 4]])).map(i => i.count)).toEqual([4, 0, 0])
  })
})

describe('countByCategory', () => {
  it('counts a child toward its parent too', () => {
    const txs = [{ categoryId: 2 }, { categoryId: 2 }, { categoryId: 1 }, { categoryId: 3 }] as Transaction[]
    const c = countByCategory(txs, cats)
    expect([c.get(2), c.get(1), c.get(3)]).toEqual([2, 3, 1])
  })
})

describe('accountOptions', () => {
  const list = [acc(1, 'Zeta'), acc(2, 'Alfa'), acc(3, 'Visa', { type: 'Credit', currentBalance: -50 }), acc(4, 'Caja', { type: 'Cash' }), acc(5, 'Vieja', { isHidden: true })]
  it('groups by type, sorts by name and marks negative balances', () => {
    const o = accountOptions(list)
    expect(o.map(i => [i.label, i.group])).toEqual([['Alfa', 'Bancos'], ['Zeta', 'Bancos'], ['Visa', 'Tarjetas de crédito'], ['Caja', 'Efectivo']])
    expect(o.find(i => i.label === 'Visa')).toMatchObject({ meta: '−$50.00', metaNeg: true })
  })
  it('lists hidden accounts only when asked and counts per account', () => {
    expect(accountOptions(list, { withHidden: true }).map(i => i.label)).toContain('Vieja')
    const counts = countByAccount([{ accountId: 2 }, { accountId: 2 }, { accountId: 3 }] as Transaction[])
    expect(accountOptions(list, { counts }).map(i => i.count)).toEqual([2, 0, 1, 0])
  })
})

describe('chipLabel', () => {
  it('says the empty label, the single name or the amount picked', () => {
    const args = ['Categoría', (id: number) => `c${id}`, (n: number) => `${n} categorías`] as const
    expect([chipLabel([], ...args), chipLabel([7], ...args), chipLabel([1, 2], ...args)]).toEqual(['Categoría', 'c7', '2 categorías'])
  })
})
