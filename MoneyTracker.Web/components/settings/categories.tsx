'use client'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Async, Avatar, Btn, Card, Pill, Seg } from '@/components/ui'
import { useCategoryTree, type CategoryNode } from '@/lib/api/categories'
import { CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from '@/lib/api/icons'
import { byKind, sortedChildren, type CategoryKind } from '@/lib/categories'
import { CategoryForm } from './category-form'

type Open = { item?: CategoryNode } | null

function Row({ c, child, onOpen }: { c: CategoryNode; child?: boolean; onOpen: () => void }) {
  const Icon = (c.icon && CATEGORY_ICONS[c.icon]) || FALLBACK_CATEGORY_ICON
  return (
    <button type="button" onClick={onOpen} aria-label={`Editar ${c.name}`} className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left hover:bg-soft/60 ${child ? 'pl-10' : ''} ${c.isHidden ? 'opacity-60' : ''}`}>
      <Avatar size={child ? 34 : 40} color={c.color ?? undefined} icon={<Icon size={child ? 16 : 18} />} name={c.name} />
      <div className="flex-1 min-w-0">
        <div className="font-semibold flex items-center gap-2 flex-wrap"><span className="truncate">{c.name}</span>{c.isSystem && <Pill>Sistema</Pill>}{c.isHidden && <Pill>Oculta</Pill>}{c.isPossibleDuplicate && <Pill tone="warn">Posible duplicada</Pill>}</div>
        <div className="text-mute text-[12px]">{c.transactionCount ? `${c.transactionCount} ${c.transactionCount === 1 ? 'movimiento' : 'movimientos'}` : 'Sin movimientos'}</div>
      </div>
    </button>
  )
}

export function Categorias() {
  const query = useCategoryTree()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [open, setOpen] = useState<Open>(null)
  const [only, setOnly] = useState<'all' | 'unused' | 'duplicate'>('all')
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Seg value={kind} onChange={setKind} options={[['expense', 'Gastos'], ['income', 'Ingresos']] as const} />
        <Btn size="sm" v="primary" onClick={() => setOpen({})}><Plus size={15} />Categoría</Btn>
      </div>
      <Seg value={only} onChange={setOnly} options={[['all', 'Todas'], ['unused', 'Sin uso'], ['duplicate', 'Duplicadas']] as const} className="self-start" />
      <Async query={query}>
        {tree => {
          const roots = byKind(tree, kind)
          // Filtered, subcategories are listed on their own.
          const matches = (c: CategoryNode) => (only === 'unused' ? !c.transactionCount && !c.isSystem && !c.children?.length : !!c.isPossibleDuplicate)
          const list = only === 'all' ? roots : roots.flatMap(c => [c, ...sortedChildren(c)]).filter(matches)
          return (
            <>
              {list.length
                ? <Card className="p-1.5">{list.map(c => <div key={c.id}><Row c={c} onOpen={() => setOpen({ item: c })} />{only === 'all' && sortedChildren(c).map(ch => <Row key={ch.id} c={ch} child onOpen={() => setOpen({ item: ch })} />)}</div>)}</Card>
                : <Card className="p-8 text-center text-mute">{only === 'all' ? 'No hay categorías de este tipo.' : 'Ninguna.'}</Card>}
              {open && <CategoryForm key={open.item?.id ?? 'new'} item={open.item} kind={kind} tops={tree} close={() => setOpen(null)} />}
            </>
          )
        }}
      </Async>
    </div>
  )
}
