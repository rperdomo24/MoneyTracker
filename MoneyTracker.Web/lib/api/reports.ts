'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import { keys, unwrapAs } from './queries'

// /reports/* have no OpenAPI response schema: these mirror the parts of the DTOs the screen uses.
export type CategoryRow = { categoryName: string; totalSpent: number; transactionCount: number; color: string | null }
export type CardRow = { accountId: number; accountName: string; cardName: string; bankName: string | null; totalSpent: number; transactionCount: number; estimatedBenefit: number }
export type MerchantRow = { merchantName: string; totalSpent: number; transactionCount: number; topCategory: string | null }
export type RecommendationRow = { message: string }
export type ReportTx = { date: string; name: string; categoryName: string; amount: number; isExpense: boolean; accountName: string; merchant: string }
export type ReportSummary = { totalIncome: number; totalExpenses: number; finalBalance: number; totalCard: number; totalCash: number; transactionCount: number }
export type MonthlyReport = {
  year: number; month: number
  summary: ReportSummary
  transactions: ReportTx[]
  categorySummary: CategoryRow[]; incomeCategorySummary: CategoryRow[]; cardSummary: CardRow[]; merchantSummary: MerchantRow[]; recommendations: RecommendationRow[]
}
export type RangeReport = { from: string; to: string; summary: ReportSummary; transactions: ReportTx[]; categorySummary: CategoryRow[]; incomeCategorySummary: CategoryRow[] }

// Both periods share one shape on screen; month-only parts (cards, merchants, recommendations) are empty for a range.
export type Period = { kind: 'month'; year: number; month: number } | { kind: 'range'; from: string; to: string; categories: string[] }
export type Report = Omit<MonthlyReport, 'year' | 'month'> & { raw: unknown }

const asReport = (r: MonthlyReport | RangeReport): Report => ({
  summary: r.summary, transactions: r.transactions, categorySummary: r.categorySummary, incomeCategorySummary: r.incomeCategorySummary,
  cardSummary: 'cardSummary' in r ? r.cardSummary : [], merchantSummary: 'merchantSummary' in r ? r.merchantSummary : [], recommendations: 'recommendations' in r ? r.recommendations : [], raw: r,
})

const periodKey = (p: Period) => (p.kind === 'month' ? ['monthly', p.year, p.month] : ['range', p.from, p.to, ...p.categories])

export const useReport = (p: Period, enabled = true) =>
  useQuery({
    queryKey: [...keys.reports, ...periodKey(p)], enabled,
    queryFn: async (): Promise<Report> => asReport(p.kind === 'month'
      ? await unwrapAs<MonthlyReport>(api.POST('/api/v1/reports/monthly', { body: { year: p.year, month: p.month } }))
      : await unwrapAs<RangeReport>(api.POST('/api/v1/reports/range', { body: { from: p.from, to: p.to, categoryNames: p.categories } }))),
  })

const aiKey = (p: Period) => [...keys.reports, 'ai', ...periodKey(p)]

// Cached analysis for the period; the API answers an error when there is none yet, which just means "not analysed".
export const useCachedAnalysis = (p: Period, enabled = true) =>
  useQuery({
    queryKey: aiKey(p), enabled, retry: false,
    queryFn: () => p.kind === 'month'
      ? unwrapAs<string>(api.GET('/api/v1/reports/monthly/ai-analysis', { params: { query: { year: p.year, month: p.month } } }))
      : unwrapAs<string>(api.GET('/api/v1/reports/range/ai-analysis', { params: { query: { from: p.from, to: p.to } } })),
  })

export const useAnalyze = (p: Period) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (report: Report) => p.kind === 'month'
      ? unwrapAs<string>(api.POST('/api/v1/reports/monthly/ai-analysis', { body: { report: report.raw as never, forceRefresh: true } }))
      : unwrapAs<string>(api.POST('/api/v1/reports/range/ai-analysis', { body: { report: report.raw as never, forceRefresh: true } })),
    onSuccess: text => qc.setQueryData(aiKey(p), text),
  })
}

// Same cache entry as the Reportes screen, so Planear and Reportes share one request.
export const useMonthlyReport = (year: number, month: number) => useReport({ kind: 'month', year, month })
