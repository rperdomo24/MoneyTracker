'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { problemMessage } from './errors'
import { keys, send, unwrapAs } from './queries'

// These endpoints have no OpenAPI response schema: this mirrors GmailConnectionDto, EmailImportItemDto and EmailReviewSuggestionDto.
export type GmailConnection = { id: number; email: string; lastSyncAtUtc: string | null; autoSyncEnabled: boolean; syncIntervalMinutes: number }
export type EmailItem = { id: number; from: string; subject: string | null; receivedAtUtc: string; bodyText: string; amount: number | null; provider: string | null }
export type EmailSuggestion = {
  type: 'Income' | 'Expense' | 'Transfer' | string; amount: number; dateLocal: string; merchant: string; description: string
  suggestedAccountId: number | null; suggestedCategoryId: number | null; provider: string
  suggestedDestinationAccountId?: number | null; accountHint?: string; destinationAccountHint?: string; confidence?: number
}
export type EmailReview = { emailImportItemId: number; items: EmailSuggestion[] }

export const emailKeys = { rules: [...keys.emailImport, 'rules'], connection: [...keys.emailImport, 'connection'], pending: [...keys.emailImport, 'pending'] }

// Not connected is a 200 with an empty body, which `unwrap` would treat as an error. The client has already read the body into `data`.
async function connection(): Promise<GmailConnection | null> {
  const { data, response } = (await api.GET('/api/v1/email-import/connection')) as { data?: GmailConnection; response: Response }
  if (!response.ok) throw new Error(await problemMessage(response.clone()))
  return data ?? null
}
export const useGmailConnection = () =>
  useQuery({ queryKey: emailKeys.connection, queryFn: connection })
export const usePendingEmails = (enabled: boolean) =>
  useQuery({ queryKey: emailKeys.pending, enabled, queryFn: () => unwrapAs<EmailItem[]>(api.GET('/api/v1/email-import/pending')) })

export const authorizationUrl = async () => (await unwrapAs<{ url: string }>(api.GET('/api/v1/email-import/authorization-url'))).url
export const disconnectGmail = () => send(api.DELETE('/api/v1/email-import/connection'))
export const setAutoSync = (enabled: boolean, intervalMinutes: number) => send(api.PUT('/api/v1/email-import/auto-sync', { body: { enabled, intervalMinutes } }))
export const syncNow = () => unwrapAs<number>(api.POST('/api/v1/email-import/sync'))
export const dismissEmail = (id: number) => send(api.POST('/api/v1/email-import/items/{id}/dismiss', { params: { path: { id } } }))
export const markEmailImported = (id: number) => send(api.POST('/api/v1/email-import/items/{id}/imported', { params: { path: { id } } }))
export const reviewSuggestions = (ids: number[]) => unwrapAs<EmailReview[]>(api.POST('/api/v1/email-import/review-suggestions', { body: ids }))

export type ImportRule = { id: number; senderPattern: string; bankLabel: string; subjectIncludeKeywords: string | null; subjectExcludeKeywords: string | null; defaultAccountId: number | null; isActive: boolean }
export const useImportRules = (enabled: boolean) =>
  useQuery({ queryKey: emailKeys.rules, enabled, queryFn: () => unwrapAs<ImportRule[]>(api.GET('/api/v1/email-import/rules')) })
export const saveImportRule = (r: Omit<ImportRule, 'id'> & { id?: number }) => send(api.PUT('/api/v1/email-import/rules', { body: { ...r, id: r.id ?? 0 } }))
export const deleteImportRule = (id: number) => send(api.DELETE('/api/v1/email-import/rules/{id}', { params: { path: { id } } }))
