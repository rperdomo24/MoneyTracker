import { describe, expect, it } from 'vitest'
import type { Installment, Loan } from './api/loans'
import { filterLoans, interestOf, loanDay, nextInstallment, owedToYou, toDateTime, validateLoan, validatePayment, type LoanForm } from './loans'

const inst = (n: number, over: Partial<Installment> = {}): Installment => ({ id: n, installmentNumber: n, dueDate: '2026-12-25T00:00:00', expectedAmount: 50, paidAmount: 0, pendingAmount: 50, isPaid: false, isOverdue: false, isPartiallyPaid: false, ...over })
const loan = (over: Partial<Loan> = {}): Loan => ({
  id: 1, contactName: 'Ana', description: null, principalAmount: 100, interestRate: 0, numberOfInstallments: null, firstPaymentDate: null, paymentFrequency: null, startDate: '2026-12-01T00:00:00', dueDate: null, status: 'Active', notes: null,
  interestAmount: 0, totalOwed: 100, totalPaid: 0, balance: 100, overpaymentAmount: 0, isOverdue: false, progressPercent: 0, installmentQuota: 0, payments: [], installments: [], ...over,
})

describe('loan lists', () => {
  const list = [loan(), loan({ id: 2, status: 'PaidOff', balance: 0 }), loan({ id: 3, status: 'Forgiven', balance: 40 }), loan({ id: 4, balance: 25 })]
  it('filters by status', () => {
    expect(filterLoans(list, 'active').map(l => l.id)).toEqual([1, 4])
    expect(filterLoans(list, 'paid').map(l => l.id)).toEqual([2])
    expect(filterLoans(list, 'forgiven').map(l => l.id)).toEqual([3])
    expect(filterLoans(list, 'all')).toHaveLength(4)
  })
  it('adds up only what active loans still owe', () => expect(owedToYou(list)).toBe(125))
  it('finds the first unpaid installment by number', () => {
    expect(nextInstallment(loan({ installments: [inst(2), inst(1, { isPaid: true }), inst(3)] }))?.installmentNumber).toBe(2)
    expect(nextInstallment(loan())).toBeUndefined()
  })
})

describe('dates', () => {
  it('reads the first 10 characters and sends midnight', () => {
    expect(loanDay('2026-12-25T00:00:00Z')).toBe('2026-12-25')
    expect(loanDay(null)).toBe('')
    expect(toDateTime('2026-12-25')).toBe('2026-12-25T00:00:00')
  })
})

describe('validateLoan', () => {
  const ok: LoanForm = { name: 'Ana', what: '', amount: '100', rate: '5', plan: false, count: '', first: '', frequency: 'Monthly', start: '2026-12-01', notes: '', due: '' }
  it('accepts a complete form', () => expect(validateLoan(ok)).toEqual({}))
  it('asks for what is missing', () => {
    expect(validateLoan({ ...ok, name: '', amount: '' })).toEqual({ name: 'Escribe a quién le prestas', amount: 'Escribe el monto' })
    expect(validateLoan({ ...ok, amount: '0' }).amount).toMatch(/mayor que cero/)
    expect(validateLoan({ ...ok, rate: '-1' }).rate).toBeDefined()
  })
  it('rejects a first installment before the loan date', () => {
    expect(validateLoan({ ...ok, plan: true, count: '6', first: '2026-11-30' }).first).toMatch(/antes del préstamo/)
  })
  it('needs count and first date only when paying in installments', () => {
    expect(validateLoan({ ...ok, plan: true })).toEqual({ count: 'Escribe cuántas cuotas son', first: 'Elige la fecha de la primera cuota' })
    expect(validateLoan({ ...ok, plan: true, count: '6', first: '2027-01-01' })).toEqual({})
  })
})

describe('interestOf', () => {
  it('rounds to cents half to even like the server', () => {
    expect(interestOf(10, 1.25)).toBe(0.12)
    expect(interestOf(10, 1.35)).toBe(0.14)
    expect(interestOf(100, 5)).toBe(5)
    expect(interestOf(100, 0)).toBe(0)
  })
})

describe('validatePayment', () => {
  it('accepts up to the balance and no more', () => {
    expect(validatePayment('100', '2026-12-25', 100)).toEqual({})
    expect(validatePayment('100.01', '2026-12-25', 100).amount).toMatch(/más de lo que falta/)
    expect(validatePayment('', '2026-12-25', 100).amount).toBe('Escribe el monto')
    expect(validatePayment('10', '', 100).date).toBeDefined()
  })
})
