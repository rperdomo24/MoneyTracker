'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, unwrapAs } from './queries'

// /reports/monthly has no OpenAPI response schema: this mirrors the parts of MonthlyReportDto the screen uses.
export type CategoryRow = { categoryName: string; totalSpent: number; transactionCount: number; color: string | null }
export type CardRow = { accountId: number; accountName: string; cardName: string; bankName: string | null; totalSpent: number; transactionCount: number; estimatedBenefit: number }
export type MerchantRow = { merchantName: string; totalSpent: number; transactionCount: number; topCategory: string | null }
export type MonthlyReport = {
  year: number; month: number
  summary: { totalIncome: number; totalExpenses: number; finalBalance: number; totalCard: number; totalCash: number; transactionCount: number }
  categorySummary: CategoryRow[]; incomeCategorySummary: CategoryRow[]; cardSummary: CardRow[]; merchantSummary: MerchantRow[]
}

export const useMonthlyReport = (year: number, month: number) =>
  useQuery({ queryKey: [...keys.reports, 'monthly', year, month], queryFn: () => unwrapAs<MonthlyReport>(api.POST('/api/v1/reports/monthly', { body: { year, month } })) })
