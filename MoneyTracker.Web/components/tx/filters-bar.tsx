'use client'
import { Search } from 'lucide-react'
import { Input, Seg, Select } from '@/components/ui'
import type { Account, Category } from '@/lib/api/types'
import { PERIODS, type Filters, type KindFilter } from '@/lib/filters'

type Props = { value: Filters; onChange: (f: Filters) => void; accounts: Account[]; categories: Category[]; hideAccount?: boolean; onClear?: () => void }

const KINDS: readonly (readonly [KindFilter, string])[] = [['', 'Todos'], ['expense', 'Gastos'], ['income', 'Ingresos'], ['transfer', 'Transferencias']]

const ACTIVE = 'ring-2 ring-brand2'

export function FiltersBar({ value, onChange, accounts, categories, hideAccount, onClear }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch })
  const sortedCats = [...categories].filter(c => !c.isHidden).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))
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
      <div className={hideAccount ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'grid grid-cols-1 sm:grid-cols-3 gap-2'}>
        <Select aria-label="Periodo" className={value.period !== 'ThisMonth' ? ACTIVE : ''} value={value.period} onChange={e => set({ period: e.target.value as Filters['period'] })}>
          {PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        {!hideAccount && (
          <Select aria-label="Cuenta" className={value.acc.length ? ACTIVE : ''} value={value.acc[0] ?? ''} onChange={e => set({ acc: e.target.value ? [Number(e.target.value)] : [] })}>
            <option value="">Todas las cuentas</option>
            {accounts.filter(a => !a.isHidden).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        )}
        <Select aria-label="Categoría" className={value.cat.length ? ACTIVE : ''} value={value.cat[0] ?? ''} onChange={e => set({ cat: e.target.value ? [Number(e.target.value)] : [] })}>
          <option value="">Todas las categorías</option>
          {sortedCats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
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
