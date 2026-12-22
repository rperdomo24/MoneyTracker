'use client'
import { api } from './client'
import { send } from './queries'
import type { components } from './schema'

export type AccountBody = components['schemas']['AccountDto']

export const createAccount = (account: AccountBody, initialBalance: number) => send(api.POST('/api/v1/accounts/with-initial-balance', { body: { account, initialBalance } }))
// The API ignores currentBalance on update: balance changes go through adjustBalance.
export const updateAccount = (id: number, account: AccountBody) => send(api.PUT('/api/v1/accounts/{id}', { params: { path: { id } }, body: { ...account, id } }))
export const adjustBalance = (id: number, newBalance: number, reason: string | null) => send(api.POST('/api/v1/accounts/{id}/adjust-balance', { params: { path: { id } }, body: { newBalance, reason } }))
export const toggleNetWorth = (id: number) => send(api.POST('/api/v1/accounts/{id}/toggle-net-worth', { params: { path: { id } } }))
