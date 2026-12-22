import { describe, expect, it } from 'vitest'
import { percent, savingsRate, share, toCsv, topCategoryByCard } from './reports'

describe('share', () => {
  it('is the part over the total, ignoring signs, capped at 1', () => {
    expect(share(25, 100)).toBe(0.25)
    expect(share(-25, -100)).toBe(0.25)
    expect(share(150, 100)).toBe(1)
  })
  it('is 0 when there is no total', () => {
    expect(share(10, 0)).toBe(0)
    expect(percent(10, 0)).toBe('0%')
  })
  it('rounds the percent', () => expect(percent(1, 3)).toBe('33%'))
})

describe('savingsRate', () => {
  it('is balance over income, null without income', () => {
    expect(savingsRate(2000, 3000)).toBe(67)
    expect(savingsRate(-300, 3000)).toBe(-10)
    expect(savingsRate(100, 0)).toBeNull()
  })
})

describe('toCsv', () => {
  it('quotes commas and quotes and neutralizes formulas', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', -5, '-x']])).toBe('"a,b","say ""hi""",\'=SUM(A1),-5,\'-x')
  })
})

describe('topCategoryByCard', () => {
  it('picks each account\'s biggest expense category and ignores income', () => {
    const tx = (accountName: string, categoryName: string, amount: number, isExpense = true) => ({ accountName, categoryName, amount, isExpense })
    const top = topCategoryByCard([tx('Visa', 'Comida', 10), tx('Visa', 'Ocio', 30), tx('Visa', 'Salario', 999, false), tx('Otra', 'Hogar', 5)])
    expect(top.get('Visa')).toBe('Ocio')
    expect(top.get('Otra')).toBe('Hogar')
    expect(top.has('Nada')).toBe(false)
  })
})
