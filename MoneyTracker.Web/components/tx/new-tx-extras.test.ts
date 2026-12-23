import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveExtras } from './new-tx-extras'

const contribution = vi.fn()
const payment = vi.fn()
vi.mock('@/lib/api/goals', () => ({ addContribution: (b: unknown) => contribution(b), useGoals: () => ({}) }))
vi.mock('@/lib/api/loans', () => ({ addPayment: (b: unknown) => payment(b), useLoans: () => ({}) }))

const tx = { amount: -20, date: '2026-12-23T00:00:00' }

describe('saveExtras', () => {
  beforeEach(() => { contribution.mockReset(); payment.mockReset() })

  it('links the new movement to a goal or a loan', async () => {
    expect(await saveExtras(7, { files: [], link: 'goal:3' }, tx)).toBe('')
    expect(contribution).toHaveBeenCalledWith({ goalId: 3, amount: 20, date: tx.date, notes: null, linkedTransactionId: 7 })
    expect(await saveExtras(7, { files: [], link: 'loan:4' }, tx)).toBe('')
    expect(payment).toHaveBeenCalledWith({ loanId: 4, amount: 20, date: tx.date, notes: null, transactionId: 7 })
  })

  it('says what failed instead of throwing', async () => {
    payment.mockRejectedValue(new Error('Es más de lo que falta.'))
    expect(await saveExtras(7, { files: [], link: 'loan:4' }, tx)).toContain('Es más de lo que falta.')
    expect(await saveExtras(0, { files: [], link: 'loan:4' }, tx)).toContain('editándolo')
  })
})
