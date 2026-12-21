import { describe, expect, it } from 'vitest'
import { parsePct } from './pct'

describe('parsePct', () => {
  it('reads human percentages', () => {
    expect(parsePct('5')).toBe(5)
    expect(parsePct('5 %')).toBe(5)
    expect(parsePct('2,5')).toBe(2.5)
    expect(parsePct('0.05')).toBe(0.05)
  })

  it('rejects invalid or out-of-range values', () => {
    expect(parsePct('101')).toBeNull()
    expect(parsePct('-1')).toBeNull()
    expect(parsePct('abc')).toBeNull()
    expect(parsePct('150', 200)).toBe(150)
  })
})
