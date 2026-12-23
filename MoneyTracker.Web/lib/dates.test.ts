import { describe, expect, it, afterAll, beforeAll } from 'vitest'
import { addDays, addMonths, cardCycle, daysBetween, dateKey, fdate, half, mEnd, mStart, parseDateOnly, rel } from './dates'

describe('date keys', () => {
  it('parseDateOnly keeps the calendar day (no UTC shift)', () => {
    const d = parseDateOnly('2026-12-21')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 21])
    expect(dateKey(d)).toBe('2026-12-21')
  })

  it('adds days and months across boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15')
    expect(addMonths('2026-01-15', 1, 31)).toBe('2026-02-28')
  })

  it('computes month bounds and day differences', () => {
    expect(mStart('2026-12-21')).toBe('2026-12-01')
    expect(mEnd('2026-02-10')).toBe('2026-02-28')
    expect(daysBetween('2026-12-21', '2026-12-25')).toBe(4)
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
  })

  it('formats relative and short dates in Spanish', () => {
    expect(rel('2026-12-21', '2026-12-21')).toBe('Hoy')
    expect(rel('2026-12-22', '2026-12-21')).toBe('Mañana')
    expect(rel('2026-12-20', '2026-12-21')).toBe('Ayer')
    expect(rel('2026-12-26', '2026-12-21')).toBe('En 5 días')
    expect(rel('2026-12-11', '2026-12-21')).toBe('Hace 10 días')
    expect(fdate('2026-12-21')).toMatch(/21/)
  })
})

describe('cardCycle', () => {
  it('pays on the first payment day AFTER the cut', () => {
    expect(cardCycle(15, 5, '2026-12-10')).toEqual({ cut: '2026-12-15', pay: '2027-01-05' })
  })

  it('moves to next month once the cut has passed', () => {
    expect(cardCycle(15, 5, '2026-12-21')).toEqual({ cut: '2027-01-15', pay: '2027-02-05' })
  })

  it('pays in the same month when the payment day is later than the cut', () => {
    expect(cardCycle(5, 25, '2026-12-01')).toEqual({ cut: '2026-12-05', pay: '2026-12-25' })
  })

  it('clamps short months', () => {
    expect(cardCycle(31, 10, '2026-02-01').cut).toBe('2026-02-28')
  })
})

describe('half', () => {
  it('returns the fortnight containing the date', () => {
    expect(half('2026-12-21')).toEqual({ h: 2, start: '2026-12-16', end: '2026-12-31' })
    expect(half('2026-12-15')).toEqual({ h: 1, start: '2026-12-01', end: '2026-12-15' })
    expect(half('2026-02-20').end).toBe('2026-02-28')
  })
})

describe('parseDateOnly in El Salvador (UTC-6)', () => {
  const tz = process.env.TZ
  beforeAll(() => { process.env.TZ = 'America/El_Salvador' })
  afterAll(() => { process.env.TZ = tz })

  it.each(['2027-02-21', '2027-02-21T00:00:00', '2027-02-21T00:00:00Z'])('keeps the day of %s', value => {
    expect(new Date(2027, 1, 21).getTimezoneOffset()).toBe(360)
    expect(dateKey(parseDateOnly(value))).toBe('2027-02-21')
    expect(fdate(value)).toContain('21')
  })
})
