import { describe, expect, it } from 'vitest'
import { percent, share } from './reports'

describe('share', () => {
  it('is the part over the total, ignoring signs, capped at 1', () => {
    expect(share(25, 100)).toBe(0.25)
    expect(share(-25, -100)).toBe(0.25)
    expect(share(150, 100)).toBe(1)
  })
  it('is 0 when there is no total', () => {
    expect(share(10, 0)).toBe(0)
    expect(percent(10, 0)).toBe('0%')
  })
  it('rounds the percent', () => expect(percent(1, 3)).toBe('33%'))
})
