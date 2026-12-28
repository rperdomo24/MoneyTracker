import { describe, expect, it } from 'vitest'
import { emptyRule, prefillFromSuggestion, ruleBody, validateRule } from './email-import'

const base = { amount: -12.5, dateLocal: '2026-12-20T14:30:00', merchant: 'Super Selectos', description: 'Compra', suggestedAccountId: 3, suggestedCategoryId: 8, provider: 'BAC' }

describe('prefillFromSuggestion', () => {
  it('turns an expense suggestion into form fields with the local date', () => {
    expect(prefillFromSuggestion({ ...base, type: 'Expense' })).toEqual({
      type: 'expense',
      prefill: { type: 'expense', amount: '12.5', merchant: 'Super Selectos', notes: 'Compra', date: '2026-12-20', accountId: '3', categoryId: '8' },
    })
  })
  it('maps income, and leaves out the category and account when none is suggested', () => {
    const r = prefillFromSuggestion({ ...base, type: 'Income', suggestedAccountId: null, suggestedCategoryId: null })
    expect(r.type).toBe('income')
    expect(r.prefill).not.toHaveProperty('accountId')
    expect(r.prefill).not.toHaveProperty('categoryId')
  })
  it('fills both ends of a transfer', () => {
    expect(prefillFromSuggestion({ ...base, type: 'Transfer', suggestedDestinationAccountId: 7 }).prefill).toMatchObject({ accountId: '3', toAccountId: '7' })
  })
  it('never prefills a category on a transfer', () => {
    expect(prefillFromSuggestion({ ...base, type: 'TransferCandidate' }).prefill).not.toHaveProperty('categoryId')
  })
})

describe('validateRule', () => {
  it('requires bank and sender and limits lengths', () => {
    expect(Object.keys(validateRule(emptyRule))).toEqual(['bank', 'sender'])
    expect(validateRule({ ...emptyRule, bank: 'BAC', sender: 'avisos@bac.com' })).toEqual({})
    expect(validateRule({ ...emptyRule, bank: 'x'.repeat(101), sender: 'a', include: 'y'.repeat(501) })).toEqual({ bank: 'Máximo 100 caracteres.', include: 'Máximo 500 caracteres.' })
  })
})

describe('ruleBody', () => {
  it('trims, nulls empty keywords and parses the account', () => {
    expect(ruleBody({ bank: ' BAC ', sender: ' a@b.com ', include: '', exclude: ' otp ', accountId: '4', active: false }, 9)).toEqual({
      id: 9, bankLabel: 'BAC', senderPattern: 'a@b.com', subjectIncludeKeywords: null, subjectExcludeKeywords: 'otp', defaultAccountId: 4, isActive: false,
    })
  })
})
