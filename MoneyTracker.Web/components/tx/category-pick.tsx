'use client'
import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import { Avatar, Card, Sheet } from '@/components/ui'
import { CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from '@/lib/api/icons'
import type { Category } from '@/lib/api/types'
import type { Usage } from '@/lib/api/usage'
import { cx } from '@/lib/cx'
import { categoryBranches, parentName, pickableCategories, searchCategories, topCategories } from '@/lib/pickers'
import { SearchBox } from './search-box'


function Tile({ c, on, onPick }: { c: Category; on: boolean; onPick: () => void }) {
  const Icon = (c.icon && CATEGORY_ICONS[c.icon]) || FALLBACK_CATEGORY_ICON
  return (
    <button type="button" onClick={onPick} aria-pressed={on} title={c.name} className={cx('flex items-center gap-2 h-12 pl-1.5 pr-3 rounded-2xl text-[13px] font-semibold text-left transition min-w-0', on ? 'bg-brand text-white' : 'bg-card shadow-card hover:bg-soft')}>
      <span className="w-9 h-9 rounded-xl grid place-items-center text-white bg-brand2 shrink-0" style={{ background: on ? 'rgb(255 255 255 / .18)' : c.color || undefined }} aria-hidden="true"><Icon size={16} /></span>
      <span className="truncate">{c.name}</span>
    </button>
  )
}

function Row({ c, child, selected, uses, from, onPick }: { c: Category; child?: boolean; selected: boolean; uses: number; from?: string; onPick: () => void }) {
  const Icon = (c.icon && CATEGORY_ICONS[c.icon]) || FALLBACK_CATEGORY_ICON
  return (
    <button type="button" onClick={onPick} aria-pressed={selected} className={cx('w-full flex items-center gap-3 p-2.5 rounded-2xl text-left', child && 'pl-8', selected ? 'bg-brand2/10' : 'hover:bg-soft/70')}>
      <Avatar size={34} color={c.color || undefined} icon={<Icon size={16} />} />
      <span className="flex-1 font-semibold text-[15px]">{c.name}{from && <span className="text-mute font-medium text-[13px]"> · {from}</span>}</span>
      {uses > 0 && <span className="text-[12px] text-mute num">{uses} {uses === 1 ? 'uso' : 'usos'}</span>}
      {selected && <Check size={18} className="text-brand2" aria-hidden="true" />}
    </button>
  )
}

// Eight tiles (most used, plus the chosen one) and a button to the full searchable list, parent -> children.
export function CategoryPick({ value, onChange, categories, usage, income }: { value: string; onChange: (id: string) => void; categories: Category[]; usage: Usage; income: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const all = pickableCategories(categories, income)
  if (!all.length) return <p className="text-mute text-[14px]">No hay categorías disponibles.</p>
  const pick = (c: Category) => { onChange(String(c.id)); setOpen(false); setQ('') }
  const row = (c: Category, child = false, from?: string) => <Row key={c.id} c={c} child={child} from={from} selected={String(c.id) === value} uses={usage[String(c.id)] ?? 0} onPick={() => pick(c)} />
  const hits = q ? searchCategories(all, q) : null
  return (
    <>
      <div className="grid grid-cols-2 gap-2">{topCategories(all, usage, value).map(c => <Tile key={c.id} c={c} on={String(c.id) === value} onPick={() => onChange(String(c.id))} />)}</div>
      <button type="button" onClick={() => setOpen(true)} className="mt-2 w-full h-11 rounded-2xl border-2 border-dashed border-line text-[14px] font-semibold text-brand2 hover:border-brand2 flex items-center justify-center gap-2">
        <Search size={16} aria-hidden="true" />Todas las categorías ({all.length})
      </button>
      <Sheet open={open} onOpenChange={o => { setOpen(o); if (!o) setQ('') }} title="Elegir categoría">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar categoría" />
        <Card className="p-1.5 mt-4">
          {hits
            ? (hits.length ? hits.map(c => row(c, false, parentName(all, c))) : <p className="p-4 text-mute text-center">Nada coincide con “{q}”</p>)
            : categoryBranches(all).map(b => <div key={b.parent.id}>{row(b.parent)}{b.children.map(c => row(c, true))}</div>)}
        </Card>
      </Sheet>
    </>
  )
}
