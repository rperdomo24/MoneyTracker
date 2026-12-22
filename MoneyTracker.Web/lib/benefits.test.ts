import { describe, expect, it } from 'vitest'
import type { Benefit } from './api/benefits'
import { rateFraction, rateLabel, summary, validateBenefit, type BenefitForm } from './benefits'

const b = (over: Partial<Benefit> = {}): Benefit => ({ id: 1, accountId: 1, name: 'Super', categoryId: null, merchantPattern: null, benefitType: 'Cashback', benefitRate: 0.05, maxMonthlyCap: null, isActive: true, accountName: 'Visa', categoryName: null, ...over })

describe('rates', () => {
  it('converts between fraction and percent without float noise', () => {
    expect(rateFraction(5)).toBe(0.05)
    expect(rateFraction(7)).toBe(0.07)
    expect(rateFraction(1.25)).toBe(0.0125)
    expect(rateLabel(0.07)).toBe('7 %')
    expect(rateLabel(0.0125)).toBe('1.25 %')
  })
  it('summarizes the conditions', () => {
    expect(summary(b())).toBe('5 % reembolso · en todo')
    expect(summary(b({ categoryName: 'Comida', merchantPattern: 'walmart', maxMonthlyCap: 50 }))).toBe('5 % reembolso · en Comida · en “walmart” · hasta $50.00 al mes')
  })
})

describe('validateBenefit', () => {
  const ok: BenefitForm = { accountId: '1', name: 'Super', type: 'Cashback', rate: '5', categoryId: '', pattern: '', cap: '' }
  it('accepts a complete form', () => expect(validateBenefit(ok)).toEqual({}))
  it('asks for what is missing', () => expect(validateBenefit({ ...ok, accountId: '', name: ' ', rate: '' })).toEqual({ account: 'Elige una tarjeta', name: 'Escribe un nombre', rate: 'Escribe un porcentaje entre 0 y 100, por ejemplo 5' }))
  it('keeps the rate within 0 to 100', () => {
    expect(validateBenefit({ ...ok, rate: '0' }).rate).toBeDefined()
    expect(validateBenefit({ ...ok, rate: '101' }).rate).toBeDefined()
    expect(validateBenefit({ ...ok, rate: '100' })).toEqual({})
  })
  it('checks the cap only when typed', () => {
    expect(validateBenefit({ ...ok, cap: 'abc' }).cap).toBeDefined()
    expect(validateBenefit({ ...ok, cap: '0' }).cap).toBeDefined()
    expect(validateBenefit({ ...ok, cap: '50.00' })).toEqual({})
  })
})
