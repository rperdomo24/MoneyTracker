'use client'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import { GENERIC_ERROR, OFFLINE_ERROR, problemMessage } from './errors'
import type { Account, Category, Merchant, TransactionFilter, TransactionSummary } from './types'

type Result<T> = { data?: T; response: Response }

// openapi-fetch resolves for HTTP errors too; turn them into thrown errors React Query understands.
// A dropped connection or a broken response must never reach the screen as the browser's own English error.
const reach = <T>(p: Promise<T>) => p.catch(() => { throw new Error(OFFLINE_ERROR) })

export async function unwrap<T>(p: Promise<Result<T>>): Promise<T> {
  const { data, response } = await reach(p)
  if (!response.ok) throw new Error(await problemMessage(response.clone()))
  if (data === undefined) throw new Error(GENERIC_ERROR)
  return data
}

export const keys = {
  accounts: ['accounts'] as const,
  categories: ['categories'] as const,
  merchants: ['merchants'] as const,
  transactions: ['transactions'] as const,
  dashboard: ['dashboard'] as const,
  budgets: ['budgets'] as const,
  notifications: ['notifications'] as const,
  emailImport: ['email-import'] as const,
  goals: ['goals'] as const,
  recurring: ['recurring'] as const,
  loans: ['loans'] as const,
  calendar: ['calendar'] as const,
  reports: ['reports'] as const,
  rules: ['rules'] as const,
  benefits: ['benefits'] as const,
}

export const useAccounts = () =>
  useQuery<Account[]>({ queryKey: keys.accounts, queryFn: () => unwrap(api.GET('/api/v1/accounts')) })

// Flat list (parents and children together): the form and filters group them client-side.
export const useCategories = () =>
  useQuery<Category[]>({ queryKey: keys.categories, queryFn: () => unwrap(api.GET('/api/v1/categories/flat')) })

export const useMerchants = () =>
  useQuery<Merchant[]>({ queryKey: keys.merchants, queryFn: () => unwrap(api.GET('/api/v1/merchants')) })

export const useTransactions = (filter: TransactionFilter) =>
  useQuery<TransactionSummary>({
    queryKey: [...keys.transactions, filter],
    queryFn: () => unwrap(api.POST('/api/v1/transactions/search', { body: filter })),
    placeholderData: keepPreviousData,
  })

// Runs a write call; HTTP errors become thrown Errors carrying the API's own message.
export async function send(p: Promise<{ response: Response }>): Promise<Response> {
  const { response } = await reach(p)
  if (!response.ok) throw new Error(await problemMessage(response.clone()))
  return response
}

// For endpoints whose OpenAPI response is `never` (no .Produces<T>() on the API side): say what they really return.
export const unwrapAs = <T>(p: Promise<{ response: Response }>) => unwrap(p as Promise<Result<T>>)
