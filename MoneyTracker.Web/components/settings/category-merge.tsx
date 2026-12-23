'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Select, Sheet } from '@/components/ui'
import { getMergePreview, mergeCategory, type CategoryNode } from '@/lib/api/categories'
import { api } from '@/lib/api/client'
import { keys, unwrap } from '@/lib/api/queries'
import { monthLabel } from '@/lib/budgets'
import { money } from '@/lib/money'

export function CategoryMerge({ source, tops, close }: { source: CategoryNode; tops: CategoryNode[]; close: () => void }) {
  const qc = useQueryClient()
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const children: CategoryNode[] = source.children ?? []
  // Same kind, never itself or one of its own children; a category with children can only move under a top one.
  const targets = tops.flatMap(t => [t, ...(t.children ?? [])])
    .filter(c => !c.isSystem && c.type === source.type && c.id !== source.id && !children.some(x => x.id === c.id) && (!children.length || !c.parentId))
  const preview = useQuery({ queryKey: [...keys.categories, 'merge', source.id, target], enabled: !!target, queryFn: () => getMergePreview(source.id!, Number(target)) })
  // The API moves only the movements it is given, even in a full merge.
  const movements = useQuery({
    queryKey: [...keys.transactions, 'of-category', source.id],
    queryFn: async () => {
      const r = await unwrap(api.POST('/api/v1/transactions/search', { body: { timePeriod: 'AllTime', fromDate: null, toDate: null, accountIds: [], categoryIds: [source.id!], types: [], searchText: '' } }))
      return (r.transactions ?? []).filter(t => t.categoryId === source.id).map(t => t.id!)
    },
  })
  const name = targets.find(c => String(c.id) === target)?.name
  const count = movements.data?.length ?? 0
  const failed = preview.error ?? movements.error

  async function merge() {
    setBusy(true)
    try {
      await mergeCategory(source.id!, Number(target), movements.data!)
      toast.success(`“${source.name}” fusionada con “${name}”`)
      await Promise.all([keys.categories, keys.transactions, keys.budgets, keys.dashboard].map(queryKey => qc.invalidateQueries({ queryKey })))
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo fusionar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title={`Fusionar “${source.name}”`}
      footer={<Btn v="primary" className="flex-1 sm:flex-none" disabled={busy || !preview.data || !movements.data} onClick={() => void merge()}>Fusionar</Btn>}>
      <div className="flex flex-col gap-5">
        <Field label="Con">
          <Select aria-label="Con" value={target} onChange={e => { setTarget(e.target.value); setError('') }}>
            <option value="">Elige una categoría</option>
            {targets.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        {preview.data && movements.data && (
          <section aria-label="Qué cambiará" className="flex flex-col gap-2 text-[14px]">
            <p><b className="num">{count}</b> {count === 1 ? 'movimiento pasa' : 'movimientos pasan'} a “{name}”.</p>
            {(preview.data.subcategoryNames?.length ?? 0) > 0 && <p>Subcategorías que se mueven: {preview.data.subcategoryNames!.join(', ')}.</p>}
            {(preview.data.budgets?.length ?? 0) > 0 && (
              <ul className="bg-card rounded-2xl divide-y divide-line">
                {preview.data.budgets!.map(b => (
                  <li key={`${b.year}-${b.month}`} className="flex justify-between gap-3 px-4 py-2">
                    <span>{monthLabel(b.year!, b.month!)} · <span className="num">{money(b.amount!)}</span></span>
                    <span className={b.willBeDropped ? 'text-neg font-semibold' : 'text-mute'}>{b.willBeDropped ? 'se descarta: el destino ya tiene' : 'se mueve'}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-mute">“{source.name}” queda vacía; puedes eliminarla después. Reglas y recurrentes que la usan no cambian. No se puede deshacer desde aquí.</p>
          </section>
        )}
        <Err>{error || (failed ? failed.message : '')}</Err>
      </div>
    </Sheet>
  )
}
