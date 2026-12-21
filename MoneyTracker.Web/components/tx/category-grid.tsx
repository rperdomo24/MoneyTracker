'use client'
import { CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from '@/lib/api/icons'
import type { Category } from '@/lib/api/types'
import { cx } from '@/lib/cx'

function Tile({ c, selected, onSelect }: { c: Category; selected: boolean; onSelect: () => void }) {
  const Icon = (c.icon && CATEGORY_ICONS[c.icon]) || FALLBACK_CATEGORY_ICON
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} title={c.name}
      className={cx('flex flex-col items-center gap-1.5 p-2 rounded-2xl text-[11px] font-semibold transition', selected ? 'bg-brand text-white' : 'hover:bg-soft')}>
      <span className="w-10 h-10 rounded-xl grid place-items-center text-white bg-brand2" style={{ background: selected ? 'rgb(255 255 255 / .15)' : c.color || undefined }}><Icon size={18} /></span>
      <span className="truncate w-full text-center">{c.name}</span>
    </button>
  )
}

// Alphabetical, icon + name; hidden and system categories never show up here.
export function CategoryGrid({ value, onChange, categories, income }: { value: string; onChange: (id: string) => void; categories: Category[]; income: boolean }) {
  const list = categories
    .filter(c => !c.isHidden && !c.isSystem && (c.type === 'Income') === income && c.type !== 'Transfer')
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))
  if (!list.length) return <p className="text-mute text-[14px]">No hay categorías disponibles.</p>
  return (
    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
      {list.map(c => <Tile key={c.id} c={c} selected={value === String(c.id)} onSelect={() => onChange(String(c.id))} />)}
    </div>
  )
}
