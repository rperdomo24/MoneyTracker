import { describe, expect, it } from 'vitest'
import { filtersToParams, parseFilters, toApiFilter } from './filters'

const parse = (qs: string) => parseFilters(new URLSearchParams(qs))

describe('filters', () => {
  it('defaults to this month with no filters and a clean URL', () => {
    const f = parse('')
    expect(f).toEqual({ period: 'ThisMonth', from: '', to: '', acc: [], cat: [], kind: '', q: '' })
    expect(filtersToParams(f).toString()).toBe('')
  })

  it('round-trips through the query string', () => {
    const f = parse('period=Custom&from=2026-12-01&to=2026-12-15&acc=2,3&cat=7&kind=expense&q=caf%C3%A9')
    expect(filtersToParams(f).toString()).toBe(new URLSearchParams('period=Custom&from=2026-12-01&to=2026-12-15&acc=2%2C3&cat=7&kind=expense&q=caf%C3%A9').toString())
  })

  it('ignores junk values', () => {
    const f = parse('period=Nope&from=21/12/2026&acc=a,-1,4&kind=weird')
    expect(f.period).toBe('ThisMonth')
    expect(f.from).toBe('')
    expect(f.acc).toEqual([4])
    expect(f.kind).toBe('')
  })

  it('builds the API filter: dates only for custom ranges, transfers by category type', () => {
    expect(toApiFilter(parse('period=LastMonth&from=2026-01-01'))).toMatchObject({ timePeriod: 'LastMonth', fromDate: null, toDate: null, types: [] })
    expect(toApiFilter(parse('period=Custom&from=2026-12-01&to=2026-12-15&kind=transfer&q=%20hi%20'))).toMatchObject({
      timePeriod: 'Custom', fromDate: '2026-12-01', toDate: '2026-12-15', types: ['Transfer'], searchText: 'hi',
    })
  })
})
