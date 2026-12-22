import { describe, expect, it } from 'vitest'
import { percent, savingsRate, share, toCsv } from './reports'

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
