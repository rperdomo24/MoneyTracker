import { describe, expect, it } from 'vitest'
import { money, parseMoney } from './money'

describe('parseMoney', () => {
  it.each([
    ['9.99', '9.99'],
    ['9.9', '9.90'],
    ['9', '9.00'],
    ['$ 1,234.50', '1234.50'],
    ['1.234', '1234.00'],
    ['0.05', '0.05'],
    ['007', '7.00'],
  ])('%s -> %s', (input, expected) => expect(parseMoney(input)).toBe(expected))

  it.each(['', '  ', 'abc', '-5', '1.2.3x', '9.999,'])('rejects %j', input => expect(parseMoney(input)).toBeNull())

  it('keeps cents exact where floats would not', () => {
    expect(parseMoney('0.1')).toBe('0.10')
    expect(parseMoney('19.99')).toBe('19.99')
  })
})

describe('money', () => {
  const norm = (s: string) => s.replace(/ /g, ' ')

  it('formats positive, negative and signed amounts', () => {
    expect(norm(money(12.5))).toBe('$12.50')
    expect(norm(money(-12.5))).toBe('−$12.50')
    expect(norm(money(3, { sign: true }))).toBe('+$3.00')
    expect(norm(money(0, { sign: true }))).toBe('$0.00')
  })

  it('can drop the cents', () => {
    expect(norm(money(1234.56, { whole: true }))).toBe('$1,235')
  })
})

describe('money zero', () => {
  it('never signs a zero', () => {
    expect(money(-0.001)).toBe('$0.00')
    expect(money(0.004, { sign: true })).toBe('$0.00')
    expect(money(-0.01)).toBe('−$0.01')
  })
})
