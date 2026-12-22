'use client'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { api } from './client'
import type { components } from './schema'
import { keys, unwrap } from './queries'

// The /dashboard endpoints do not declare their response types in OpenAPI, so these mirror
// MoneyTracker.Application/DTOs/Dashboard by hand. Amounts are decimal numbers; enums are strings.
export type DashboardSummary = { totalAssets: number; totalLiabilities: number; netWorth: number }
export type CashFlow = { totalIncome: number; totalExpenses: number; netCashFlow: number; dailyBurnRate: number; daysLeftInMonth: number; projectedMonthEnd: number }
export type BudgetItem = { categoryName: string; categoryColor: string; budgetAmount: number; usedAmount: number; remainingAmount: number; progressPercent: number; isOverBudget: boolean; isNearLimit: boolean }
export type BudgetSummary = { totalBudgeted: number; totalUsed: number; totalRemaining: number; progressPercent: number; budgetedCategoryCount: number; healthLabel: string; topCategories: BudgetItem[] }
export type SpendingPoint = { date: string; label: string; amount: number }
export type CategoryShare = { categoryId: number; categoryName: string; categoryColor: string; amount: number; percentage: number }
export type DashboardWidgets = { cashFlow: CashFlow; budgetSummary: BudgetSummary; spendingTrend: SpendingPoint[]; categoryBreakdown: CategoryShare[] }
export type FinancialAlert = { type: string; accountName: string; message: string; isUrgent: boolean; amount: number | null; limit: number | null }

// The client is typed from OpenAPI, whose response is `never` here: say what the endpoint really returns.
const read = <T>(p: Promise<{ response: Response }>) => unwrap(p as Promise<{ data?: T; response: Response }>)

const monthFilter: components['schemas']['DashboardFilterDto'] = { timePeriod: 'ThisMonth', accountIds: [], transactionFilter: 'All', excludeTransfers: false }

export const useDashboardSummary = (): UseQueryResult<DashboardSummary> =>
  useQuery({ queryKey: [...keys.dashboard, 'summary'], queryFn: () => read<DashboardSummary>(api.GET('/api/v1/dashboard/summary')) })

export const useDashboardWidgets = (): UseQueryResult<DashboardWidgets> =>
  useQuery({ queryKey: [...keys.dashboard, 'widgets'], queryFn: () => read<DashboardWidgets>(api.POST('/api/v1/dashboard/widgets', { body: monthFilter })) })

export const useDashboardAlerts = (): UseQueryResult<FinancialAlert[]> =>
  useQuery({ queryKey: [...keys.dashboard, 'alerts'], queryFn: () => read<FinancialAlert[]>(api.GET('/api/v1/dashboard/alerts')) })
