import type { Merchant } from './api/types'

// Case- and accent-insensitive search; alphabetical, hidden ones last.
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
export const filterMerchants = (list: Merchant[], search: string): Merchant[] => {
  const q = fold(search.trim())
  return list
    .filter(m => !q || fold(m.name ?? '').includes(q))
    .sort((a, b) => Number(!!a.isHidden) - Number(!!b.isHidden) || (a.name ?? '').localeCompare(b.name ?? '', 'es'))
}
