'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, unwrap } from './queries'

// Movements per account / category over the last 90 days (id -> count), for the "most used" pickers.
export type Usage = Readonly<Record<string, number>>
const NONE: Usage = {}

// Optional data: if it fails the pickers fall back to alphabetical order, so the form never waits on it.
export const useAccountUsage = (): Usage =>
  useQuery({ queryKey: [...keys.accounts, 'usage'], staleTime: 5 * 60_000, queryFn: () => unwrap(api.GET('/api/v1/accounts/usage', { params: { query: { days: 90 } } })) }).data ?? NONE
export const useCategoryUsage = (): Usage =>
  useQuery({ queryKey: [...keys.categories, 'usage'], staleTime: 5 * 60_000, queryFn: () => unwrap(api.GET('/api/v1/categories/usage', { params: { query: { days: 90 } } })) }).data ?? NONE
