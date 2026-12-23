import { describe, expect, it } from 'vitest'
import type { Recurring } from './api/recurring'
import { nextDates, filterRecurring, frequencyLabel, monthlyEstimate, recurringDay, toInstant, validateRecurring, type RecurringForm } from './recurring'

const rec = (over: Partial<Recurring> = {}): Recurring => ({
  id: 1, name: 'Netflix', amount: 12, categoryId: 1, categoryName: 'Ocio', categoryType: 'Expense', accountId: 1, accountName: 'Banco', frequency: 'Monthly',
  startDate: '2026-01-05T12:00:00Z', nextDate: '2026-12-05T12:00:00Z', lastGeneratedDate: null, endDate: null, totalOccurrences: null, occurrencesGenerated: 0, status: 'Active', description: null, paymentMethod: null, ...over,
})

describe('monthlyEstimate', () => {
  it('turns every frequency into a monthly amount and keeps income apart', () => {
    const est = monthlyEstimate([rec({ amount: 12 }), rec({ id: 2, amount: 120, frequency: 'Yearly' }), rec({ id: 3, amount: 3000, categoryType: 'Income' }), rec({ id: 4, amount: 5, frequency: 'Quarterly' })])
    expect(est.out).toBeCloseTo(12 + 10 + 5 / 3)
    expect(est.in).toBe(3000)
  })
  it('ignores paused and completed items', () => {
    expect(monthlyEstimate([rec({ status: 'Paused' }), rec({ id: 2, status: 'Completed' })])).toEqual({ out: 0, in: 0 })
  })
})

describe('filterRecurring', () => {
  const list = [rec(), rec({ id: 2, status: 'Paused' }), rec({ id: 3, totalOccurrences: 6 }), rec({ id: 4, status: 'Completed' })]
  it('filters by status and installments', () => {
    expect(filterRecurring(list, 'all')).toHaveLength(4)
    expect(filterRecurring(list, 'active').map(r => r.id)).toEqual([1, 3])
    expect(filterRecurring(list, 'paused').map(r => r.id)).toEqual([2])
    expect(filterRecurring(list, 'count').map(r => r.id)).toEqual([3])
  })
})

describe('dates and labels', () => {
  it('sends dates at noon UTC and reads the first 10 characters', () => {
    expect(toInstant('2026-12-25')).toBe('2026-12-25T12:00:00Z')
    expect(recurringDay('2026-12-25T12:00:00Z')).toBe('2026-12-25')
    expect(recurringDay(null)).toBe('')
  })
  it('names frequencies in Spanish', () => expect(frequencyLabel('BiWeekly')).toBe('Cada 2 semanas'))
})

describe('validateRecurring', () => {
  const ok: RecurringForm = { name: 'Netflix', amount: '12', categoryId: '3', accountId: '1', frequency: 'Monthly', startDate: '2026-12-25', endMode: 'never', count: '', endDate: '', notes: '' }
  it('accepts a complete form', () => expect(validateRecurring(ok, false)).toEqual({}))
  it('asks for what is missing', () => {
    expect(validateRecurring({ ...ok, name: '', amount: '', categoryId: '', accountId: '' }, false)).toEqual({ name: 'Escribe un nombre', amount: 'Escribe un monto', category: 'Elige una categoría', account: 'Elige una cuenta' })
    expect(validateRecurring({ ...ok, amount: '0' }, false).amount).toMatch(/mayor que cero/)
  })
  it('checks the ending', () => {
    expect(validateRecurring({ ...ok, endMode: 'count', count: '0' }, false).count).toBeDefined()
    expect(validateRecurring({ ...ok, endMode: 'count', count: '12' }, false)).toEqual({})
    expect(validateRecurring({ ...ok, endMode: 'date', endDate: '2026-12-25' }, false).endDate).toMatch(/después/)
    expect(validateRecurring({ ...ok, endMode: 'date', endDate: '2027-01-25' }, false)).toEqual({})
  })
  it('does not ask for the start date when editing', () => expect(validateRecurring({ ...ok, startDate: '' }, true)).toEqual({}))
})

describe('nextDates', () => {
  it('steps like the API: clamped to the month end, from the previous date', () => {
    expect(nextDates('2027-01-31', 'Monthly', { max: 3 })).toEqual(['2027-01-31', '2027-02-28', '2027-03-28'])
    expect(nextDates('2026-12-23', 'BiWeekly', { max: 2 })).toEqual(['2026-12-23', '2027-01-06'])
  })
  it('stops at the end date or at the charges left', () => {
    expect(nextDates('2026-12-01', 'Weekly', { until: '2026-12-10' })).toEqual(['2026-12-01', '2026-12-08'])
    expect(nextDates('2026-12-01', 'Daily', { left: 1 })).toEqual(['2026-12-01'])
    expect(nextDates('', 'Daily')).toEqual([])
  })
})
