import { describe, expect, it } from 'vitest'
import type { Goal } from './api/goals'
import { filterGoals, goalCaption, goalDay, validateContribution, validateGoal } from './goals'

const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 1, name: 'Viaje', targetAmount: 1000, currentAmount: 250, targetDate: '2026-12-31T00:00:00', color: '#6366f1', notes: null,
  contributionReminderDay: null, contributionReminderAmount: null, isCompleted: false, progressPercent: 25, amountRemaining: 750, daysRemaining: 10, isOverdue: false, monthlyPaceNeeded: 150, contributions: [], ...over,
})

describe('goalDay', () => {
  it('takes the day as typed, without time zones', () => {
    expect(goalDay('2026-12-31T00:00:00Z')).toBe('2026-12-31')
    expect(goalDay(null)).toBe('')
  })
})

describe('filterGoals', () => {
  const list = [goal({ id: 1 }), goal({ id: 2, isCompleted: true })]
  it('splits open and completed goals', () => {
    expect(filterGoals(list, 'open').map(g => g.id)).toEqual([1])
    expect(filterGoals(list, 'closed').map(g => g.id)).toEqual([2])
    expect(filterGoals(list, 'all')).toHaveLength(2)
  })
})

describe('goalCaption', () => {
  it('uses the API pace for goals with a date', () => {
    expect(goalCaption(goal())).toMatch(/^\$150 al mes hasta 31 dic.* 2026$/)
  })
  it('covers reached, completed, overdue and undated goals', () => {
    expect(goalCaption(goal({ currentAmount: 1000 }))).toBe('Meta alcanzada')
    expect(goalCaption(goal({ isCompleted: true, currentAmount: 1000 }))).toBe('Completada')
    expect(goalCaption(goal({ isCompleted: true }))).toBe('Cerrada con 25%')
    expect(goalCaption(goal({ isOverdue: true }))).toMatch(/^Venció el .* · faltan \$750$/)
    expect(goalCaption(goal({ targetDate: null }))).toBe('Faltan $750')
  })
})

describe('validateGoal', () => {
  const ok = { name: 'Viaje', target: '500', date: '', color: '#000', notes: '' }
  it('accepts a name and a positive amount', () => expect(validateGoal(ok)).toEqual({}))
  it('reports each problem', () => {
    expect(validateGoal({ ...ok, name: ' ', target: '' })).toEqual({ name: 'Escribe un nombre', target: 'Escribe el monto a juntar' })
    expect(validateGoal({ ...ok, target: 'abc' }).target).toMatch(/solo números/)
    expect(validateGoal({ ...ok, target: '0' }).target).toMatch(/mayor que cero/)
    expect(validateGoal({ ...ok, date: '31/12/2026' }).date).toBeDefined()
  })
})

describe('validateContribution', () => {
  it('needs a positive amount and a date', () => {
    expect(validateContribution('25', '2026-12-01')).toEqual({})
    expect(validateContribution('', '')).toEqual({ amount: 'Escribe un monto', date: 'Elige una fecha válida' })
    expect(validateContribution('0', '2026-12-01').amount).toMatch(/mayor que cero/)
  })
})

describe('goal reminder', () => {
  const form = { name: 'Viaje', target: '100', date: '', color: '#000', notes: '' }
  it('needs a real day, and a day when there is an amount', () => {
    expect(validateGoal({ ...form, day: '15', amount: '20' })).toEqual({})
    expect(validateGoal({ ...form, day: '32' }).day).toBeDefined()
    expect(validateGoal({ ...form, day: '', amount: '20' }).day).toBeDefined()
  })
})
