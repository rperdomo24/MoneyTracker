import { describe, expect, it } from 'vitest'
import { filterMerchants } from './merchants'

const m = (id: number, name: string, isHidden = false) => ({ id, name, isHidden })

describe('filterMerchants', () => {
  const list = [m(1, 'Walmart'), m(2, 'Café Ñandú'), m(3, 'Amazon', true), m(4, 'Super Selectos')]
  it('sorts alphabetically with hidden ones last', () => expect(filterMerchants(list, '').map(x => x.id)).toEqual([2, 4, 1, 3]))
  it('ignores case and accents', () => {
    expect(filterMerchants(list, 'CAFE').map(x => x.id)).toEqual([2])
    expect(filterMerchants(list, ' selectos ').map(x => x.id)).toEqual([4])
  })
  it('returns nothing when no name matches', () => expect(filterMerchants(list, 'zzz')).toEqual([]))
})
