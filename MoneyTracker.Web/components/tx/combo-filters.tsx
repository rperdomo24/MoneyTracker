'use client'
import { CalendarDays, ChevronDown, Tag, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Btn, ChipTrigger, ComboShell, OptionList } from '@/components/ui'
import { PERIODS, type Filters } from '@/lib/filters'
import type { Account, Category } from '@/lib/api/types'
import { accountOptions, categoryOptions, chipLabel, type ComboItem } from '@/lib/combo'

// Chip that opens a multi-select list. Nothing is applied until "Aplicar" (or the popover closes), so each tick does not refetch.
function MultiFilter({ value, onChange, items, title, icon, empty, one, many, placeholder, width }: {
  value: number[]; onChange: (v: number[]) => void; items: ComboItem[]; title: string; icon: React.ElementType; empty: string
  one: (id: number) => string; many: (n: number) => string; placeholder: string; width?: number
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  return (
    <ComboShell open={open} setOpen={o => { if (o) setDraft(value); else if (open) onChange(draft); setOpen(o) }} title={title} width={width}
      trigger={<ChipTrigger icon={icon} label={chipLabel(value, empty, one, many)} active={value.length > 0} onClear={() => onChange([])} aria-label={title} />}>
      <OptionList multi items={items} value={draft} placeholder={placeholder}
        onPick={id => setDraft(d => (d.includes(id) ? d.filter(x => x !== id) : [...d, id]))}
        onDone={c => (c === 'clear' ? setDraft([]) : (onChange(draft), setOpen(false)))} />
    </ComboShell>
  )
}

// `counts`: movements per option given the other filters (so the number says what picking it would leave).
export function CatFilter({ value, onChange, categories, counts }: { value: number[]; onChange: (v: number[]) => void; categories: Category[]; counts?: Map<number, number> }) {
  const items = useMemo(() => categoryOptions(categories, counts), [categories, counts])
  const name = (id: number) => categories.find(c => c.id === id)?.name ?? 'Categoría'
  return <MultiFilter value={value} onChange={onChange} items={items} title="Filtrar por categoría" icon={Tag} empty="Categoría" one={name} many={n => `${n} categorías`} placeholder="Buscar categoría" />
}

export function AccFilter({ value, onChange, accounts, counts }: { value: number[]; onChange: (v: number[]) => void; accounts: Account[]; counts?: Map<number, number> }) {
  const items = useMemo(() => accountOptions(accounts, { counts, withHidden: true }), [accounts, counts])
  const name = (id: number) => accounts.find(a => a.id === id)?.name ?? 'Cuenta'
  return <MultiFilter value={value} onChange={onChange} items={items} title="Filtrar por cuenta" icon={Wallet} empty="Cuenta" one={name} many={n => `${n} cuentas`} placeholder="Buscar por nombre o banco" width={390} />
}

// Single choice, no search: seven fixed periods. Anything but "Este mes" counts as an active filter.
export function PeriodFilter({ value, onChange }: { value: Filters['period']; onChange: (v: Filters['period']) => void }) {
  const [open, setOpen] = useState(false)
  const items = useMemo<ComboItem[]>(() => PERIODS.map(([, label], i) => ({ id: i, label, group: '' })), [])
  const index = PERIODS.findIndex(([v]) => v === value)
  return (
    <ComboShell open={open} setOpen={setOpen} title="Periodo" width={240}
      trigger={<ChipTrigger icon={CalendarDays} label={PERIODS[index]?.[1] ?? 'Este mes'} active={value !== 'ThisMonth'} onClear={() => onChange('ThisMonth')} aria-label="Periodo" />}>
      <OptionList items={items} value={index} searchable={false} placeholder="Periodo" onPick={i => { setOpen(false); onChange(PERIODS[i]![0]) }} />
    </ComboShell>
  )
}

// Bulk actions: pick one option and it applies at once.
export function CatAction({ categories, onPick, disabled }: { categories: Category[]; onPick: (id: number) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const items = useMemo(() => categoryOptions(categories), [categories])
  return (
    <ComboShell open={open} setOpen={setOpen} title="Mover a la categoría" trigger={<Btn size="sm" disabled={disabled}><Tag size={15} />Recategorizar<ChevronDown size={14} /></Btn>}>
      <OptionList items={items} value={null} placeholder="Buscar categoría" onPick={id => { setOpen(false); onPick(id) }} />
    </ComboShell>
  )
}

export function AccAction({ accounts, onPick, disabled }: { accounts: Account[]; onPick: (id: number) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const items = useMemo(() => accountOptions(accounts), [accounts])
  return (
    <ComboShell open={open} setOpen={setOpen} title="Mover a la cuenta" width={390} trigger={<Btn size="sm" disabled={disabled}><Wallet size={15} />Mover a cuenta<ChevronDown size={14} /></Btn>}>
      <OptionList items={items} value={null} placeholder="Buscar cuenta" onPick={id => { setOpen(false); onPick(id) }} />
    </ComboShell>
  )
}
