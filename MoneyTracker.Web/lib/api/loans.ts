'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { components } from './schema'

type S = components['schemas']
export type LoanStatus = S['LoanStatus']
export type LoanFrequency = 'Weekly' | 'Biweekly' | 'Monthly'
export type LoanBody = Pick<S['CreateLoanDto'], 'contactName' | 'description' | 'principalAmount' | 'interestRate' | 'numberOfInstallments' | 'firstPaymentDate' | 'paymentFrequency' | 'startDate' | 'dueDate' | 'notes'>
export type PaymentBody = { loanId: number; amount: number; date: string; notes: string | null; transactionId?: number | null }

// /loans has no OpenAPI response schema: this mirrors LoanDto, LoanPaymentDto and LoanInstallmentDto.
export type LoanPayment = { id: number; loanId: number; amount: number; date: string; notes: string | null; transactionId: number | null }
export type Installment = { id: number; installmentNumber: number; dueDate: string; expectedAmount: number; paidAmount: number; pendingAmount: number; isPaid: boolean; isOverdue: boolean; isPartiallyPaid: boolean }
export type Loan = {
  id: number; contactName: string; description: string | null; principalAmount: number; interestRate: number; numberOfInstallments: number | null; firstPaymentDate: string | null
  paymentFrequency: LoanFrequency | null; startDate: string; dueDate: string | null; status: LoanStatus; notes: string | null
  interestAmount: number; totalOwed: number; totalPaid: number; balance: number; overpaymentAmount: number; isOverdue: boolean; progressPercent: number; installmentQuota: number
  payments: LoanPayment[]; installments: Installment[]
}

export const useLoans = () => useQuery({ queryKey: keys.loans, queryFn: () => unwrapAs<Loan[]>(api.GET('/api/v1/loans')) })

export const createLoan = (b: LoanBody) => send(api.POST('/api/v1/loans', { body: b }))
// The API compares these with what it has: sending the stored values back leaves the installments alone.
export const updateLoan = (l: Loan) => send(api.PUT('/api/v1/loans/{id}', { params: { path: { id: l.id } }, body: {
  id: l.id, contactName: l.contactName, description: l.description, principalAmount: l.principalAmount, interestRate: l.interestRate, numberOfInstallments: l.numberOfInstallments,
  firstPaymentDate: l.firstPaymentDate, paymentFrequency: l.paymentFrequency, startDate: l.startDate, dueDate: l.dueDate, status: l.status, notes: l.notes,
} }))
export const deleteLoan = (id: number) => send(api.DELETE('/api/v1/loans/{id}', { params: { path: { id } } }))
export const markPaidOff = (id: number) => send(api.POST('/api/v1/loans/{id}/mark-paid-off', { params: { path: { id } } }))
export const forgiveLoan = (id: number) => send(api.POST('/api/v1/loans/{id}/forgive', { params: { path: { id } }, body: { reason: null } }))
export const reopenLoan = (id: number) => send(api.POST('/api/v1/loans/{id}/reopen', { params: { path: { id } } }))
export const addPayment = (b: PaymentBody) => send(api.POST('/api/v1/loans/payments', { body: b }))
export const deletePayment = (paymentId: number) => send(api.DELETE('/api/v1/loans/payments/{paymentId}', { params: { path: { paymentId } } }))
export const restorePayment = (paymentId: number) => send(api.POST('/api/v1/loans/payments/{paymentId}/restore', { params: { path: { paymentId } } }))
