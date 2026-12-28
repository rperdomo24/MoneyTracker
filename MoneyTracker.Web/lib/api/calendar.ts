'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { components } from './schema'

type S = components['schemas']
export type EventType = 'CreditCut' | 'CreditDue' | 'Recurring' | 'LoanInstallment' | 'LoanDue' | 'GoalDeadline' | 'Reminder' | 'GoalContribution'
export type ReminderBody = Pick<S['CalendarReminderDto'], 'title' | 'date' | 'notes' | 'color' | 'isRecurring' | 'recurrenceFrequency' | 'recurrenceEndDate'>

// The calendar endpoints have no OpenAPI response schema: this mirrors CalendarEventDto and CalendarReminderDto.
export type CalendarEvent = { type: EventType; title: string; subtitle: string | null; amount: number | null; color: string | null; entityId: number | null; navigationUrl: string | null; status?: 'Pending' | 'Paid' | 'Overdue' | null }
export type Reminder = { id: number; title: string; date: string; notes: string | null; color: string; isRecurring: boolean; recurrenceFrequency: S['NullableOfRecurringFrequency']; recurrenceEndDate: string | null }
export type DayTotals = { income: number; expense: number }

// Events and totals are keyed by day of the month (already in the user's time zone on the server).
export const useCalendarEvents = (year: number, month: number) =>
  useQuery({ queryKey: [...keys.calendar, 'events', year, month], queryFn: () => unwrapAs<Record<string, CalendarEvent[]>>(api.GET('/api/v1/calendar/events', { params: { query: { year, month } } })) })
export const useDayTotals = (year: number, month: number) =>
  useQuery({ queryKey: [...keys.calendar, 'totals', year, month], queryFn: () => unwrapAs<Record<string, DayTotals>>(api.GET('/api/v1/calendar/day-totals', { params: { query: { year, month } } })) })
export const useReminders = (year: number, month: number) =>
  useQuery({ queryKey: [...keys.calendar, 'reminders', year, month], queryFn: () => unwrapAs<Reminder[]>(api.GET('/api/v1/calendar/reminders', { params: { query: { year, month } } })) })

export const createReminder = (b: ReminderBody) => send(api.POST('/api/v1/calendar/reminders', { body: b }))
export const updateReminder = (id: number, b: ReminderBody) => send(api.PUT('/api/v1/calendar/reminders/{id}', { params: { path: { id } }, body: { ...b, id } }))
export const deleteReminder = (id: number) => send(api.DELETE('/api/v1/calendar/reminders/{id}', { params: { path: { id } } }))
