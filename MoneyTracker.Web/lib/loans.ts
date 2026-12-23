import type { Installment, Loan, LoanFrequency } from './api/loans'
import { parseMoney } from './money'

// The API sends date-only values as midnight; the first 10 characters are the day (no Date parsing, no time zones).
export const loanDay = (value: string | null): string => (value ?? '').slice(0, 10)
export const toDateTime = (day: string): string => `${day}T00:00:00`

export const FREQUENCIES: readonly (readonly [LoanFrequency, string])[] = [['Weekly', 'Cada semana'], ['Biweekly', 'Cada 2 semanas'], ['Monthly', 'Cada mes']]

export type LoanFilter = 'active' | 'paid' | 'forgiven' | 'all'
const STATUS = { active: 'Active', paid: 'PaidOff', forgiven: 'Forgiven' } as const
export const filterLoans = (list: Loan[], f: LoanFilter): Loan[] => list.filter(l => f === 'all' || l.status === STATUS[f])

// Sum of what active loans still owe you. The API has no such total, so it is built from each loan's own balance.
export const owedToYou = (list: Loan[]): number => list.filter(l => l.status === 'Active').reduce((s, l) => s + l.balance, 0)

export const nextInstallment = (l: Loan): Installment | undefined => [...l.installments].sort((a, b) => a.installmentNumber - b.installmentNumber).find(i => !i.isPaid)

export type LoanForm = { name: string; what: string; amount: string; rate: string; plan: boolean; count: string; first: string; frequency: LoanFrequency; start: string; notes: string; due: string }
export type LoanErrors = Partial<Record<'name' | 'amount' | 'rate' | 'count' | 'first' | 'start' | 'due', string>>
const DAY = /^\d{4}-\d{2}-\d{2}$/

export function validateLoan(f: LoanForm): LoanErrors {
  const e: LoanErrors = {}
  if (!f.name.trim()) e.name = 'Escribe a quién le prestas'
  const amount = parseMoney(f.amount)
  if (!amount) e.amount = f.amount.trim() ? 'Usa solo números, por ejemplo 100.00' : 'Escribe el monto'
  else if (Number(amount) <= 0) e.amount = 'El monto debe ser mayor que cero'
  if (f.rate.trim() && !(Number(f.rate) >= 0 && Number.isFinite(Number(f.rate)))) e.rate = 'Usa un número, por ejemplo 5'
  if (!DAY.test(f.start)) e.start = 'Elige la fecha del préstamo'
  if (!f.plan && f.due && DAY.test(f.start) && f.due < f.start) e.due = 'El vencimiento no puede ser antes del préstamo'
  if (f.plan) {
    if (!(Number.isInteger(Number(f.count)) && Number(f.count) >= 1)) e.count = 'Escribe cuántas cuotas son'
    if (!DAY.test(f.first)) e.first = 'Elige la fecha de la primera cuota'
    else if (DAY.test(f.start) && f.first < f.start) e.first = 'La primera cuota no puede ser antes del préstamo'
  }
  return e
}

// Flat interest like the server (Math.Round to cents, half to even): 10.00 at 1.25% is 0.12, not 0.13.
export function interestOf(principal: number, rate: number): number {
  const x = principal * rate
  const fl = Math.floor(x)
  const half = Math.abs(x - fl - 0.5) < 1e-9
  return (half ? (fl % 2 === 0 ? fl : fl + 1) : Math.round(x)) / 100
}

export function validatePayment(amount: string, date: string, balance: number): { amount?: string; date?: string } {
  const e: { amount?: string; date?: string } = {}
  const value = parseMoney(amount)
  if (!value) e.amount = amount.trim() ? 'Usa solo números, por ejemplo 25.00' : 'Escribe el monto'
  else if (Number(value) <= 0) e.amount = 'El monto debe ser mayor que cero'
  else if (Math.round(Number(value) * 100) > Math.round(balance * 100)) e.amount = 'Es más de lo que falta por cobrar'
  if (!DAY.test(date)) e.date = 'Elige la fecha'
  return e
}
