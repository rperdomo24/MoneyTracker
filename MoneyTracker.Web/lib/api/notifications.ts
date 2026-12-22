'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'

// These endpoints have no OpenAPI response schema: this mirrors NotificationDto.
export type NotificationType = 'BudgetAlert' | 'LoanReminder' | 'General' | 'CreditCardCut' | 'CreditCardDue' | 'CalendarReminder' | 'GoalContributionReminder' | 'EmailTransactionsFound'
export type AppNotification = { id: number; title: string; message: string; type: NotificationType; isRead: boolean; link?: string | null; createdAt: string }

export const useNotifications = (enabled = true) =>
  useQuery({ queryKey: [...keys.notifications, 'list'], enabled, queryFn: () => unwrapAs<AppNotification[]>(api.GET('/api/v1/notifications', { params: { query: { count: 30 } } })) })

// Polled so the bell badge follows jobs that create notifications while the app stays open.
export const useUnreadCount = () =>
  useQuery({ queryKey: [...keys.notifications, 'unread'], refetchInterval: 60_000, queryFn: () => unwrapAs<number>(api.GET('/api/v1/notifications/unread-count')) })

export const markRead = (id: number) => send(api.POST('/api/v1/notifications/{id}/read', { params: { path: { id } } }))
export const markAllRead = () => send(api.POST('/api/v1/notifications/read-all'))
