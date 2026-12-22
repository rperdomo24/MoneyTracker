import { describe, expect, it } from 'vitest'
import { prefillFromSuggestion } from './email-import'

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
  it('never prefills a category on a transfer', () => {
    expect(prefillFromSuggestion({ ...base, type: 'TransferCandidate' }).prefill).not.toHaveProperty('categoryId')
  })
})
