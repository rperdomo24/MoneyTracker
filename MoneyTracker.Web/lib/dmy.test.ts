import { describe, expect, it } from 'vitest'
import { dmy, parseDmy } from './dates'

describe('dd/mm/aaaa', () => {
  it('goes both ways and refuses dates that do not exist', () => {
    expect(dmy('2026-12-05')).toBe('05/12/2026')
    expect(parseDmy('5/12/2026')).toBe('2026-12-05')
    for (const bad of ['31/02/2026', '2026-12-05', '12/05', '1/13/2026']) expect(parseDmy(bad)).toBe('')
  })
})
