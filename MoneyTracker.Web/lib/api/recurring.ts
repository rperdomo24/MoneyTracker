'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { components } from './schema'

type S = components['schemas']
export type Frequency = S['RecurringFrequency']
export type RecurringStatus = S['RecurringStatus']
export type RecurringBody = Pick<S['RecurringTransactionDto'], 'name' | 'amount' | 'categoryId' | 'accountId' | 'frequency' | 'startDate' | 'endDate' | 'totalOccurrences' | 'description' | 'paymentMethod'>

// /recurring-transactions has no OpenAPI response schema: this mirrors RecurringTransactionDto.
export type Recurring = {
  id: number; name: string; amount: number; categoryId: number; categoryName: string | null; categoryType: 'Income' | 'Expense' | 'Transfer' | null
  accountId: number; accountName: string | null; frequency: Frequency; startDate: string; nextDate: string; lastGeneratedDate: string | null
  endDate: string | null; totalOccurrences: number | null; occurrencesGenerated: number; status: RecurringStatus; description: string | null; paymentMethod: S['NullableOfPaymentMethodEnum']
}

export const useRecurring = () => useQuery({ queryKey: keys.recurring, queryFn: () => unwrapAs<Recurring[]>(api.GET('/api/v1/recurring-transactions')) })

export const createRecurring = (b: RecurringBody) => send(api.POST('/api/v1/recurring-transactions', { body: b }))
export const updateRecurring = (id: number, b: RecurringBody) => send(api.PUT('/api/v1/recurring-transactions/{id}', { params: { path: { id } }, body: { ...b, id } }))
export const deleteRecurring = (id: number) => send(api.DELETE('/api/v1/recurring-transactions/{id}', { params: { path: { id } } }))
export const setRecurringStatus = (id: number, status: RecurringStatus) => send(api.PUT('/api/v1/recurring-transactions/{id}/status', { params: { path: { id } }, body: { status } }))
