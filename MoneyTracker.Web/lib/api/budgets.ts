'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { Category } from './types'
import type { components } from './schema'

type S = components['schemas']
export type PaycheckPeriod = S['PaycheckPeriod']
export type RolloverMode = S['RolloverMode']

// /budgets endpoints have no OpenAPI response schema: this mirrors BudgetWithUsageDto.
export type Budget = { id: number; categoryId: number; year: number; month: number; amount: number; includeChildren: boolean; rolloverEnabled: boolean; rolloverMode: RolloverMode; paycheckPeriod: PaycheckPeriod }
export type BudgetUsage = { budget: Budget; category: Category; used: number; directUsed: number; remaining: number; progressPercent: number; hasChildren: boolean; halved?: boolean }

export const getBudgets = (year: number, month: number, half: 0 | 1 | 2 = 0) =>
  unwrapAs<BudgetUsage[]>(api.GET('/api/v1/budgets/monthly', { params: { query: { year, month, halfMonth: half } } }))

export const useBudgets = (year: number, month: number, half: 0 | 1 | 2, enabled = true) =>
  useQuery({
    enabled,
    queryKey: [...keys.budgets, year, month, half],
    queryFn: () => getBudgets(year, month, half),
  })

// PUT creates the budget for (category, month) or updates the one that exists.
export const saveBudget = (b: Pick<Budget, 'categoryId' | 'year' | 'month' | 'amount' | 'includeChildren' | 'rolloverEnabled' | 'rolloverMode' | 'paycheckPeriod'>) =>
  send(api.PUT('/api/v1/budgets', { body: b }))

export const deleteBudget = (id: number) => send(api.DELETE('/api/v1/budgets/{id}', { params: { path: { id } } }))

// Returns how many budgets were copied (months that already have one for a category are skipped).
export const copyBudgets = (from: { year: number; month: number }, to: { year: number; month: number }) =>
  unwrapAs<number>(api.POST('/api/v1/budgets/copy-month', { body: { fromYear: from.year, fromMonth: from.month, toYear: to.year, toMonth: to.month } }))

export type ProposalLine = { categoryId: number; name: string; average: number; proposed: number; nonMonthly: boolean; existing: number | null; canCreate: boolean }
export type Proposal = { year: number; month: number; monthsUsed: number; income: number; incomeIsEstimate: boolean; cardDebt: number; lines: ProposalLine[] }
export const getProposal = () => unwrapAs<Proposal>(api.GET('/api/v1/budgets/proposal' as never))
