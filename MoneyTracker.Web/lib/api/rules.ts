'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { keys, send, unwrapAs } from './queries'

export type RuleField = 'Name' | 'Amount' | 'Category' | 'Merchant'
export type RuleOperator = 'Contains' | 'Equals' | 'StartsWith' | 'EndsWith' | 'GreaterThan' | 'LessThan' | 'GreaterThanOrEqual' | 'LessThanOrEqual'
export type ActionType = 'SetMerchant' | 'SetCategory' | 'SetName'
export type RuleCondition = { field: RuleField; operator: RuleOperator; value: string }
export type RuleAction = { actionType: ActionType; categoryId: number | null; merchantId: number | null; stringValue: string | null }
export type RuleBody = { name: string; isEnabled: boolean; applyToHistorical: boolean; applyFromDate: string | null; order: number; conditions: RuleCondition[]; actions: RuleAction[] }
// /rules has no OpenAPI response schema: this mirrors TransactionRuleDto.
export type Rule = RuleBody & { id: number }

export const useRules = () => useQuery({ queryKey: keys.rules, queryFn: () => unwrapAs<Rule[]>(api.GET('/api/v1/rules')) })

export const createRule = (b: RuleBody) => send(api.POST('/api/v1/rules', { body: b as never }))
export const updateRule = (id: number, b: RuleBody) => send(api.PUT('/api/v1/rules/{id}', { params: { path: { id } }, body: { ...b, id } as never }))
export const deleteRule = (id: number) => send(api.DELETE('/api/v1/rules/{id}', { params: { path: { id } } }))
export const setRuleEnabled = (id: number, enabled: boolean) => send(api.PUT('/api/v1/rules/{id}/enabled', { params: { path: { id } }, body: { enabled } }))
export const reorderRules = (orderedIds: number[]) => send(api.PUT('/api/v1/rules/order', { body: { orderedIds } }))
// Both return how many transactions changed, as the response body.
export const applyRule = (id: number) => unwrapAs<number>(api.POST('/api/v1/rules/{id}/apply', { params: { path: { id } } }))
// Mirrors RulePreviewDto: what applying would change.
export type RulePreview = { count: number; sample: { transactionId: number; date: string; name: string; amount: number }[] }
export const previewRules = (ruleId?: number) => unwrapAs<RulePreview>(api.GET('/api/v1/rules/preview', { params: { query: ruleId ? { ruleId } : {} } }))
export const applyAllRules = () => unwrapAs<number>(api.POST('/api/v1/rules/apply'))
