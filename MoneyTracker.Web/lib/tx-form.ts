import { parseMoney } from './money'
import { addDays, today } from './dates'
import { txDay } from './transactions'
import type { Category, Transaction } from './api/types'
import type { components } from './api/schema'

export type TxType = 'expense' | 'income' | 'transfer'
export type FormState = { type: TxType; amount: string; accountId: string; toAccountId: string; categoryId: string; merchant: string; date: string; notes: string; title: string }
export type FormErrors = Partial<Record<'amount' | 'account' | 'toAccount' | 'category' | 'date', string>>
type TransactionBody = components['schemas']['TransactionDto']
type TransferBody = components['schemas']['CreateTransferDto']

export const emptyForm = (type: TxType, date: string = today()): FormState => ({ type, amount: '', accountId: '', toAccountId: '', categoryId: '', merchant: '', date, notes: '', title: '' })

export function formFromTransaction(t: Transaction, type: TxType, toAccountId = ''): FormState {
  return {
    type,
    amount: Math.abs(t.amount ?? 0).toFixed(2),
    accountId: String(t.accountId ?? ''),
    toAccountId,
    categoryId: type === 'transfer' ? '' : String(t.categoryId ?? ''),
    merchant: t.merchantName ?? '',
    date: txDay(t),
    notes: t.description ?? '',
    title: ownTitle(t),
  }
}

// The name is filled from the merchant or category when nothing was written: that is not a description.
export const ownTitle = (t: Transaction): string => (!t.name || [t.merchantName, t.category?.name, 'Movimiento'].includes(t.name) ? '' : t.name)

export const isDirty = (a: FormState, b: FormState) => JSON.stringify(a) !== JSON.stringify(b)

export function validateForm(s: FormState): FormErrors {
  const e: FormErrors = {}
  const amount = parseMoney(s.amount)
  if (!amount) e.amount = s.amount.trim() ? 'Usa solo números, por ejemplo 9.99' : 'Escribe un monto'
  else if (Number(amount) <= 0) e.amount = 'El monto debe ser mayor que cero'
  else if (amount.length > 15) e.amount = 'El monto es demasiado grande'
  if (!s.accountId) e.account = s.type === 'transfer' ? 'Elige la cuenta de origen' : 'Elige una cuenta'
  if (s.type === 'transfer') {
    if (!s.toAccountId) e.toAccount = 'Elige la cuenta destino'
    else if (s.toAccountId === s.accountId) e.toAccount = 'Elige una cuenta destino distinta'
  } else if (!s.categoryId) e.category = 'Elige una categoría'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) e.date = 'Elige una fecha'
  return e
}

// The API takes decimals as JSON numbers (not strings). A value with at most 2 decimals and < 1e12 survives
// Number() -> JSON.stringify unchanged ("9.90" -> 9.9), so nothing is lost; validateForm caps the size.
export const amountNumber = (s: string): number => Number(parseMoney(s) ?? 0)

// Date-only input: midnight local time. When editing without changing the day, the original time is kept.
const dateTime = (s: FormState, original?: Transaction) => (original?.date && txDay(original) === s.date ? original.date : `${s.date}T00:00:00`)

export function toTransactionBody(s: FormState, ctx: { merchantId: number | null; category?: Category; original?: Transaction }): TransactionBody {
  const o = ctx.original
  return {
    ...(o ? { id: o.id } : {}),
    name: (s.title.trim() || s.merchant.trim() || ctx.category?.name || 'Movimiento').slice(0, 100),
    date: dateTime(s, o),
    amount: amountNumber(s.amount),
    description: s.notes.trim(),
    categoryId: Number(s.categoryId),
    accountId: Number(s.accountId),
    merchantId: ctx.merchantId,
    paymentMethod: o?.paymentMethod ?? null,
    status: o?.status ?? 'Completed',
    scheduledDate: o?.scheduledDate ?? null,
    isSystemGenerated: o?.isSystemGenerated ?? false,
    // The API derives the sign from the category on update too, but only if it receives it.
    category: ctx.category as TransactionBody['category'],
  }
}

export const toTransferBody = (s: FormState): TransferBody => ({
  fromAccountId: Number(s.accountId),
  toAccountId: Number(s.toAccountId),
  amount: amountNumber(s.amount),
  date: `${s.date}T00:00:00`,
  description: s.notes.trim(),
})

export const quickDates = (): [string, string][] => [[today(), 'Hoy'], [addDays(today(), -1), 'Ayer']]
