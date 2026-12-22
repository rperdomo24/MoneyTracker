import type { ActionType, Rule, RuleAction, RuleCondition, RuleField, RuleOperator } from './api/rules'
import { parseMoney } from './money'

export const FIELDS: readonly (readonly [RuleField, string])[] = [['Name', 'Nombre'], ['Amount', 'Monto'], ['Category', 'Categoría'], ['Merchant', 'Comercio']]
const OP_LABEL: Record<RuleOperator, string> = { Contains: 'contiene', Equals: 'es igual a', StartsWith: 'empieza con', EndsWith: 'termina con', GreaterThan: 'mayor que', LessThan: 'menor que', GreaterThanOrEqual: 'mayor o igual a', LessThanOrEqual: 'menor o igual a' }
const OPS: Record<RuleField, RuleOperator[]> = {
  Name: ['Contains', 'Equals', 'StartsWith', 'EndsWith'],
  Amount: ['GreaterThan', 'LessThan', 'Equals', 'GreaterThanOrEqual', 'LessThanOrEqual'],
  Category: ['Equals'], Merchant: ['Equals'],
}
export const operatorsFor = (f: RuleField): readonly (readonly [RuleOperator, string])[] => OPS[f].map(o => [o, OP_LABEL[o]] as const)
export const defaultOperator = (f: RuleField): RuleOperator => OPS[f][0]!
export const ACTIONS: readonly (readonly [ActionType, string])[] = [['SetCategory', 'Poner categoría'], ['SetMerchant', 'Poner comercio'], ['SetName', 'Cambiar el nombre a']]

type Names = { categories: Map<number, string>; merchants: Map<number, string> }

export function describeCondition(c: RuleCondition, n: Names): string {
  const field = FIELDS.find(f => f[0] === c.field)?.[1] ?? c.field
  const value = c.field === 'Category' ? n.categories.get(Number(c.value)) ?? '?' : c.field === 'Merchant' ? n.merchants.get(Number(c.value)) ?? '?' : c.field === 'Name' ? `“${c.value}”` : c.value
  return `${field} ${OP_LABEL[c.operator]} ${value}`
}
export function describeAction(a: RuleAction, n: Names): string {
  if (a.actionType === 'SetCategory') return `categoría ${n.categories.get(a.categoryId ?? -1) ?? '?'}`
  if (a.actionType === 'SetMerchant') return `comercio ${n.merchants.get(a.merchantId ?? -1) ?? '?'}`
  return `nombre “${a.stringValue ?? ''}”`
}
export const describeRule = (r: Rule, n: Names): string => `Si ${r.conditions.map(c => describeCondition(c, n)).join(' y ')} → ${r.actions.map(a => describeAction(a, n)).join(', ')}`

export type ConditionDraft = { field: RuleField; operator: RuleOperator; value: string }
export type ActionDraft = { actionType: ActionType; categoryId: string; merchantId: string; text: string }
export type RuleDraft = { name: string; applyToHistorical: boolean; conditions: ConditionDraft[]; actions: ActionDraft[] }
export type RuleErrors = { name?: string; conditions?: string; actions?: string }

export function validateRule(d: RuleDraft): RuleErrors {
  const e: RuleErrors = {}
  if (!d.name.trim()) e.name = 'Escribe un nombre'
  if (!d.conditions.length) e.conditions = 'Agrega al menos una condición'
  else if (d.conditions.some(c => !c.value.trim() || (c.field === 'Amount' && parseMoney(c.value.replace(/^-/, '')) === null))) e.conditions = 'Completa todas las condiciones (el monto debe ser un número)'
  if (!d.actions.length) e.actions = 'Agrega al menos una acción'
  else if (d.actions.some(a => (a.actionType === 'SetCategory' && !a.categoryId) || (a.actionType === 'SetMerchant' && !a.merchantId) || (a.actionType === 'SetName' && !a.text.trim()))) e.actions = 'Completa todas las acciones'
  return e
}

// The server parses with its own culture: send a plain invariant decimal ("-1234.50"), never what was typed.
const amountValue = (raw: string): string => {
  const t = raw.trim()
  const neg = t.startsWith('-')
  return (neg ? '-' : '') + (parseMoney(neg ? t.slice(1) : t) ?? t)
}
export const toConditions = (list: ConditionDraft[]): RuleCondition[] => list.map(c => ({ field: c.field, operator: c.operator, value: c.field === 'Amount' ? amountValue(c.value) : c.value.trim() }))
export const toActions = (list: ActionDraft[]): RuleAction[] => list.map(a => ({
  actionType: a.actionType,
  categoryId: a.actionType === 'SetCategory' ? Number(a.categoryId) : null,
  merchantId: a.actionType === 'SetMerchant' ? Number(a.merchantId) : null,
  stringValue: a.actionType === 'SetName' ? a.text.trim() : null,
}))
export const fromRule = (r: Rule): RuleDraft => ({
  name: r.name ?? '', applyToHistorical: r.applyToHistorical,
  conditions: r.conditions.map(c => ({ field: c.field, operator: c.operator, value: c.value })),
  actions: r.actions.map(a => ({ actionType: a.actionType, categoryId: a.categoryId ? String(a.categoryId) : '', merchantId: a.merchantId ? String(a.merchantId) : '', text: a.stringValue ?? '' })),
})

// New order after moving one rule up or down; null when it cannot move.
export function moved(ids: number[], id: number, delta: -1 | 1): number[] | null {
  const i = ids.indexOf(id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= ids.length) return null
  const next = [...ids]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}
