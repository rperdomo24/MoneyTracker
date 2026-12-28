'use client'
import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Confirm, Err, Field, Input, Select, Seg, Sheet } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createCategory, deleteCategory, setCategoryHidden, updateCategory, type CategoryNode } from '@/lib/api/categories'
import { CATEGORY_ICONS } from '@/lib/api/icons'
import { keys } from '@/lib/api/queries'
import type { CategoryIconName } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { parentChoices, validateCategory, type CategoryKind } from '@/lib/categories'
import { GOAL_COLORS } from '@/lib/goals'
import { CategoryMerge } from './category-merge'

const ICONS = Object.keys(CATEGORY_ICONS) as CategoryIconName[]

export function CategoryForm({ item, kind, tops, close, initialName = '', onCreated }: { item?: CategoryNode; kind: CategoryKind; tops: CategoryNode[]; close: () => void; initialName?: string; onCreated?: (name: string, parentId: number | null) => void }) {
  const qc = useQueryClient()
  const system = !!item?.isSystem
  const initial = { name: item?.name ?? initialName, kind: item ? (item.type === 'Income' ? 'income' : 'expense') as CategoryKind : kind, parentId: item?.parentId ? String(item.parentId) : '', icon: (item?.icon ?? 'Category') as CategoryIconName, color: item?.color ?? GOAL_COLORS[0] as string }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [nameError, setNameError] = useState<string>()
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [merging, setMerging] = useState(false)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setNameError(undefined); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)
  const hasChildren = (item?.children?.length ?? 0) > 0
  const parents = parentChoices(tops.filter(c => (c.type === 'Income') === (f.kind === 'income')), item)

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: keys.categories })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }

  function save() {
    const error = validateCategory(f.name)
    if (error) return setNameError(error)
    const body = { name: f.name.trim(), parentId: f.parentId ? Number(f.parentId) : null, type: item?.type ?? (f.kind === 'income' ? 'Income' as const : 'Expense' as const), icon: f.icon, color: f.color, isHidden: item?.isHidden ?? false }
    return run(async () => {
      if (item) return updateCategory(item.id!, body)
      await createCategory(body)
      onCreated?.(body.name, body.parentId)
    }, item ? 'Categoría actualizada' : 'Categoría creada')
  }

  if (merging) return <CategoryMerge source={item!} tops={tops} close={close} />

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={item ? (system ? item.name ?? 'Categoría' : 'Editar categoría') : 'Nueva categoría'}
      footer={<>{item && !system && <Btn v="danger" disabled={busy} onClick={() => setAsking(true)}>Eliminar</Btn>}{!system && <Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn>}</>}>
      {discard}
      {/* stopPropagation: opened from the movement form, a submit would bubble to it through the portal. */}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); e.stopPropagation(); void save() }}>
        {system && <p className="text-[14px] text-mute">Es una categoría del sistema: no se puede editar ni eliminar, solo ocultar.</p>}
        {!system && (
          <>
            {!item && !onCreated && <Seg value={f.kind} onChange={k => set({ kind: k, parentId: '' })} options={[['expense', 'Gasto'], ['income', 'Ingreso']] as const} className="w-full [&>button]:flex-1" />}
            <Field label="Nombre"><Input aria-label="Nombre" autoFocus value={f.name} maxLength={100} onChange={e => set({ name: e.target.value })} invalid={!!nameError} /><Err>{nameError}</Err></Field>
            {!hasChildren && (
              <Field label="Dentro de">
                <Select aria-label="Dentro de" value={f.parentId} onChange={e => set({ parentId: e.target.value })}>
                  <option value="">Ninguna (categoría principal)</option>
                  {parents.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Color">
              <div className="flex flex-wrap gap-2">
                {GOAL_COLORS.map(c => <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={f.color === c} onClick={() => set({ color: c })} style={{ background: c }} className={cx('w-9 h-9 rounded-full', f.color === c && 'ring-2 ring-offset-2 ring-ink ring-offset-bg')} />)}
              </div>
            </Field>
            <Field label="Ícono">
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-56 overflow-y-auto p-1">
                {ICONS.map(name => {
                  const Icon = CATEGORY_ICONS[name]
                  return <button key={name} type="button" aria-label={`Ícono ${name}`} aria-pressed={f.icon === name} onClick={() => set({ icon: name })} className={cx('h-10 rounded-xl grid place-items-center', f.icon === name ? 'bg-brand text-white' : 'bg-soft hover:bg-line')}><Icon size={18} /></button>
                })}
              </div>
            </Field>
          </>
        )}
        {!!item?.transactionCount && <Link href={`/movimientos?period=AllTime&cat=${item.id}`} className="self-start text-[14px] font-semibold text-brand2 dark:text-lime">Ver sus movimientos</Link>}
        {item && (
          <div className="flex flex-wrap gap-2">{!system && <Btn size="sm" disabled={busy} onClick={() => setMerging(true)}>Fusionar con otra…</Btn>}<Btn size="sm" disabled={busy} onClick={() => void run(() => setCategoryHidden(item.id!, !item.isHidden), item.isHidden ? 'Categoría visible' : 'Categoría oculta')}>{item.isHidden ? 'Mostrar en las listas' : 'Ocultar de las listas'}</Btn></div>
        )}
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking} onOpenChange={setAsking} title="¿Eliminar esta categoría?" body={`Sus movimientos pasan a "Sin categoría" y sus subcategorías quedan como principales.${item?.transactionCount ? ` Tiene ${item.transactionCount} movimientos.` : ''} No se puede deshacer desde aquí.`} ok="Eliminar" cancel="Cancelar" danger onOk={() => void run(() => deleteCategory(item!.id!), 'Categoría eliminada')} />
    </Sheet>
  )
}
