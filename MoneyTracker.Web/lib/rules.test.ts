import { describe, expect, it } from 'vitest'
import type { Rule } from './api/rules'
import { defaultOperator, describeRule, fromRule, moved, operatorsFor, toActions, toConditions, validateRule, type RuleDraft } from './rules'

const names = { categories: new Map([[5, 'Comida']]), merchants: new Map([[2, 'Walmart']]) }
const rule: Rule = {
  id: 1, name: 'Super', isEnabled: true, applyToHistorical: true, applyFromDate: null, order: 0,
  conditions: [{ field: 'Name', operator: 'Contains', value: 'wal' }, { field: 'Amount', operator: 'LessThan', value: '-10.00' }, { field: 'Merchant', operator: 'Equals', value: '2' }],
  actions: [{ actionType: 'SetCategory', categoryId: 5, merchantId: null, stringValue: null }, { actionType: 'SetName', categoryId: null, merchantId: null, stringValue: 'Compra' }],
}

describe('toConditions amounts', () => {
  it('sends a plain invariant decimal and keeps the sign', () => {
    const c = (value: string) => toConditions([{ field: 'Amount', operator: 'GreaterThan', value }])[0]!.value
    expect(c('1,50')).toBe('1.50')
    expect(c('1.234')).toBe('1234.00')
    expect(c(' -12,5 ')).toBe('-12.50')
    expect(toConditions([{ field: 'Name', operator: 'Contains', value: ' Café ' }])[0]!.value).toBe('Café')
  })
})

describe('rules', () => {
  it('describes a rule in Spanish with names for category and merchant', () => {
    expect(describeRule(rule, names)).toBe('Si Nombre contiene “wal” y Monto menor que -10.00 y Comercio es igual a Walmart → categoría Comida, nombre “Compra”')
  })
  it('offers operators by field', () => {
    expect(operatorsFor('Category').map(o => o[0])).toEqual(['Equals'])
    expect(operatorsFor('Amount')).toHaveLength(5)
    expect(defaultOperator('Amount')).toBe('GreaterThan')
  })
  it('round-trips a rule through the draft', () => {
    const draft = fromRule(rule)
    expect(toConditions(draft.conditions)).toEqual(rule.conditions)
    expect(toActions(draft.actions)).toEqual(rule.actions)
  })
  it('moves a rule one place or says it cannot', () => {
    expect(moved([1, 2, 3], 2, -1)).toEqual([2, 1, 3])
    expect(moved([1, 2, 3], 2, 1)).toEqual([1, 3, 2])
    expect(moved([1, 2, 3], 1, -1)).toBeNull()
    expect(moved([1, 2, 3], 3, 1)).toBeNull()
  })
})

describe('validateRule', () => {
  const ok: RuleDraft = { name: 'Super', applyToHistorical: true, conditions: [{ field: 'Name', operator: 'Contains', value: 'wal' }], actions: [{ actionType: 'SetCategory', categoryId: '5', merchantId: '', text: '' }] }
  it('accepts a complete rule', () => expect(validateRule(ok)).toEqual({}))
  it('asks for a name, conditions and actions', () => {
    expect(validateRule({ ...ok, name: ' ', conditions: [], actions: [] })).toEqual({ name: 'Escribe un nombre', conditions: 'Agrega al menos una condición', actions: 'Agrega al menos una acción' })
  })
  it('checks each row is complete', () => {
    expect(validateRule({ ...ok, conditions: [{ field: 'Name', operator: 'Contains', value: ' ' }] }).conditions).toBeDefined()
    expect(validateRule({ ...ok, conditions: [{ field: 'Amount', operator: 'GreaterThan', value: 'abc' }] }).conditions).toBeDefined()
    expect(validateRule({ ...ok, conditions: [{ field: 'Amount', operator: 'LessThan', value: '-50' }] })).toEqual({})
    expect(validateRule({ ...ok, actions: [{ actionType: 'SetMerchant', categoryId: '', merchantId: '', text: '' }] }).actions).toBeDefined()
    expect(validateRule({ ...ok, actions: [{ actionType: 'SetName', categoryId: '', merchantId: '', text: 'Compra' }] })).toEqual({})
  })
})
