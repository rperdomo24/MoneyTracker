import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from './api/calendar'
import { dayKey, eventHref, eventSubtitle, monthGrid, upcomingEvents, validateReminder, type ReminderForm } from './calendar'

const ev = (type: CalendarEvent['type'], subtitle: string | null, over: Partial<CalendarEvent> = {}): CalendarEvent => ({ type, title: 'X', subtitle, amount: null, color: null, entityId: 1, navigationUrl: null, ...over })

describe('monthGrid', () => {
  it('starts on Monday and pads full weeks', () => {
    const g = monthGrid(2026, 12) // 1 Dec 2026 is a Tuesday
    expect(g[0]).toEqual([null, 1, 2, 3, 4, 5, 6])
    expect(g.every(w => w.length === 7)).toBe(true)
    expect(g.flat().filter(Boolean)).toHaveLength(31)
    expect(g.at(-1)).toEqual([28, 29, 30, 31, null, null, null])
  })
  it('handles a month that starts on Monday and one on Sunday', () => {
    expect(monthGrid(2026, 6)[0]![0]).toBe(1) // 1 Jun 2026 is a Monday
    expect(monthGrid(2026, 2)[0]).toEqual([null, null, null, null, null, null, 1]) // 1 Feb 2026 is a Sunday
  })
})

describe('eventSubtitle', () => {
  it.each([
    [ev('CreditCut', 'Statement closes'), 'Cierra el estado de cuenta'],
    [ev('CreditDue', 'Payment due · $120.50'), 'Pago pendiente · $120.50'],
    [ev('CreditDue', 'Payment date'), 'Fecha de pago'],
    [ev('Recurring', 'Monthly · Banco'), 'Cada mes · Banco'],
    [ev('LoanInstallment', 'Overdue · #2'), 'Vencida · cuota 2'],
    [ev('LoanInstallment', 'Installment #3'), 'Cuota 3'],
    [ev('LoanDue', 'Overdue'), 'Vencido'],
    [ev('GoalDeadline', 'Goal deadline · 40% reached'), 'Fecha límite · 40% logrado'],
    [ev('GoalContribution', 'Save $50.00 · 10% reached'), 'Aporta $50.00 · 10% logrado'],
    [ev('GoalContribution', 'Contribution reminder · 10% reached'), 'Recordatorio de aporte · 10% logrado'],
    [ev('Reminder', 'Llevar la factura'), 'Llevar la factura'],
    [ev('Reminder', null), ''],
  ])('%#', (e, expected) => expect(eventSubtitle(e)).toBe(expected))
})

describe('eventHref', () => {
  it('maps the Blazor routes to this app', () => {
    expect(eventHref(ev('CreditCut', null, { navigationUrl: '/accounts/7' }))).toBe('/cuentas/7')
    expect(eventHref(ev('Recurring', null, { navigationUrl: '/recurring' }))).toBe('/planear/recurrentes')
    expect(eventHref(ev('LoanDue', null, { navigationUrl: '/loans' }))).toBe('/prestamos')
    expect(eventHref(ev('GoalDeadline', null, { navigationUrl: '/goals' }))).toBe('/planear/metas')
    expect(eventHref(ev('Reminder', null))).toBeNull()
    expect(eventHref(ev('Reminder', null, { navigationUrl: '/otra' }))).toBeNull()
  })
})

describe('dayKey and validateReminder', () => {
  const ok: ReminderForm = { title: 'Pagar renta', date: '2026-12-25', notes: '', color: '#6366f1', repeat: false, frequency: 'Monthly', until: '' }
  it('pads', () => expect(dayKey(2026, 3, 4)).toBe('2026-03-04'))
  it('accepts a complete form', () => expect(validateReminder(ok)).toEqual({}))
  it('asks for what is missing', () => expect(validateReminder({ ...ok, title: ' ', date: '' })).toEqual({ title: 'Escribe un título', date: 'Elige la fecha' }))
  it('checks the end of a repetition only when it repeats', () => {
    expect(validateReminder({ ...ok, until: '2026-01-01' })).toEqual({})
    expect(validateReminder({ ...ok, repeat: true, until: '2026-01-01' }).until).toMatch(/posterior/)
    expect(validateReminder({ ...ok, repeat: true, until: '2027-01-01' })).toEqual({})
  })
})

describe('upcomingEvents', () => {
  const dec = { year: 2026, month: 12, events: { '30': [ev('CreditDue', null, { title: 'Visa' })], '31': [ev('Reminder', null, { title: 'Cierre' })] } }
  const jan = { year: 2027, month: 1, events: { '2': [ev('Recurring', null, { title: 'Netflix' })], '20': [ev('Recurring', null, { title: 'Lejos' })] } }

  it('walks across the month boundary in date order and stops after the window', () => {
    const got = upcomingEvents([dec, jan], '2026-12-30', 14).map(u => [u.date, u.event.title])
    expect(got).toEqual([['2026-12-30', 'Visa'], ['2026-12-31', 'Cierre'], ['2027-01-02', 'Netflix']])
  })

  it('returns nothing when the months have no events', () => {
    expect(upcomingEvents([{ year: 2026, month: 12 }], '2026-12-30', 14)).toEqual([])
  })
})
