'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'
import type { components } from './schema'

type S = components['schemas']
export type GoalBody = Pick<S['SavingsGoalDto'], 'name' | 'targetAmount' | 'targetDate' | 'color' | 'notes' | 'contributionReminderDay' | 'contributionReminderAmount'>
export type ContributionBody = { goalId: number; amount: number; date: string; notes: string | null; linkedTransactionId?: number | null }

// /goals has no OpenAPI response schema: this mirrors SavingsGoalDto / SavingsContributionDto.
export type Contribution = { id: number; goalId: number; amount: number; date: string; notes: string | null; linkedTransactionId?: number | null }
export type Goal = {
  id: number; name: string; targetAmount: number; currentAmount: number; targetDate: string | null; color: string; notes: string | null
  contributionReminderDay: number | null; contributionReminderAmount: number | null
  isCompleted: boolean; progressPercent: number; amountRemaining: number; daysRemaining: number | null; isOverdue: boolean; monthlyPaceNeeded: number | null
  contributions: Contribution[]
}

export const useGoals = () => useQuery({ queryKey: keys.goals, queryFn: () => unwrapAs<Goal[]>(api.GET('/api/v1/goals')) })

export const createGoal = (b: GoalBody) => send(api.POST('/api/v1/goals', { body: b }))
export const updateGoal = (id: number, b: GoalBody) => send(api.PUT('/api/v1/goals/{id}', { params: { path: { id } }, body: { ...b, id } }))
export const deleteGoal = (id: number) => send(api.DELETE('/api/v1/goals/{id}', { params: { path: { id } } }))
export const toggleGoal = (id: number) => send(api.POST('/api/v1/goals/{id}/toggle-completed', { params: { path: { id } } }))
export const addContribution = (b: ContributionBody) => send(api.POST('/api/v1/goals/contributions', { body: b }))
export const updateContribution = (id: number, b: ContributionBody) => send(api.PUT('/api/v1/goals/contributions/{contributionId}', { params: { path: { contributionId: id } }, body: { ...b, id } }))
