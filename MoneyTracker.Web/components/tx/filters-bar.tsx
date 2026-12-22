'use client'
import { Search } from 'lucide-react'
import { Input, Seg } from '@/components/ui'
import type { Account, Category } from '@/lib/api/types'
import type { Filters, KindFilter } from '@/lib/filters'
import { AccFilter, CatFilter, PeriodFilter } from './combo-filters'

// catCounts / accCounts: movements per option under the *other* filters, shown next to each option.
type Props = {
  value: Filters; onChange: (f: Filters) => void; accounts: Account[]; categories: Category[]; hideAccount?: boolean; onClear?: () => void
  catCounts?: Map<number, number>; accCounts?: Map<number, number>
}

const KINDS: readonly (readonly [KindFilter, string])[] = [['', 'Todos'], ['expense', 'Gastos'], ['income', 'Ingresos'], ['transfer', 'Transferencias']]

export function FiltersBar({ value, onChange, accounts, categories, hideAccount, onClear, catCounts, accCounts }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch })
  return (
    <div className="space-y-3 mb-5">
      <div className="relative">
        <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
        <Input type="search" aria-label="Buscar movimientos" placeholder="Buscar por nombre o nota" value={value.q} onChange={e => set({ q: e.target.value })} className="pl-11" />
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <Seg value={value.kind} onChange={kind => set({ kind })} options={KINDS} className="max-w-full overflow-x-auto no-sb" />
        {onClear && <button type="button" onClick={onClear} className="text-[13px] font-semibold text-brand2 dark:text-lime px-2">Limpiar</button>}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <PeriodFilter value={value.period} onChange={period => set({ period })} />
        {!hideAccount && <AccFilter value={value.acc} onChange={acc => set({ acc })} accounts={accounts} counts={accCounts} />}
        <CatFilter value={value.cat} onChange={cat => set({ cat })} categories={categories} counts={catCounts} />
      </div>
      {value.period === 'Custom' && (
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" aria-label="Desde" value={value.from} onChange={e => set({ from: e.target.value })} />
          <Input type="date" aria-label="Hasta" value={value.to} onChange={e => set({ to: e.target.value })} />
        </div>
      )}
    </div>
  )
}
