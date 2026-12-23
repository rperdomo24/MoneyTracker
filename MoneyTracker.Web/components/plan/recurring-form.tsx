'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Chips, Confirm, Err, Field, Input, MoneyIn, Seg, Select, Sheet } from '@/components/ui'
import { CategoryGrid } from '@/components/tx/category-grid'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createRecurring, deleteRecurring, setRecurringStatus, updateRecurring, type Recurring } from '@/lib/api/recurring'
import { keys, useAccounts, useCategories } from '@/lib/api/queries'
import { fdate, today } from '@/lib/dates'
import { money, parseMoney } from '@/lib/money'
import { FREQUENCIES, recurringDay, toInstant, validateRecurring, type EndMode, type RecurringErrors, type RecurringForm as Form, nextDates } from '@/lib/recurring'

type Kind = 'expense' | 'income'

export function RecurringFormSheet({ item, close }: { item?: Recurring; close: () => void }) {
  const qc = useQueryClient()
  const accounts = useAccounts()
  const categories = useCategories()
  const editing = !!item
  const initial: Form & { kind: Kind; next: string } = {
    next: recurringDay(item?.nextDate ?? null),
    kind: item?.categoryType === 'Income' ? 'income' : 'expense',
    name: item?.name ?? '', amount: item ? Math.abs(item.amount).toFixed(2) : '', categoryId: item ? String(item.categoryId) : '', accountId: item ? String(item.accountId) : '',
    frequency: item?.frequency ?? 'Monthly', startDate: item ? recurringDay(item.startDate) : today(),
    endMode: item?.totalOccurrences != null ? 'count' : item?.endDate ? 'date' : 'never', count: item?.totalOccurrences != null ? String(item.totalOccurrences) : '', endDate: recurringDay(item?.endDate ?? null), notes: item?.description ?? '',
  }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<RecurringErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<'delete' | 'complete' | null>(null)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  const refresh = () => qc.invalidateQueries({ queryKey: keys.recurring })
  const accountId = f.accountId || (!editing ? String(accounts.data?.find(a => !a.isHidden)?.id ?? '') : '')
  const accountItems = (accounts.data ?? []).filter(a => !a.isHidden || String(a.id) === f.accountId).map(a => [String(a.id), a.name, money(a.currentBalance ?? 0, { whole: true })] as const)

  async function save() {
    const found = validateRecurring({ ...f, accountId }, editing)
    const moved = !!item && f.next !== initial.next
    if (moved && !(f.next >= today())) return setServerError('El próximo cobro no puede ser en el pasado.')
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      const body = {
        name: f.name.trim(), amount: Number(parseMoney(f.amount)), categoryId: Number(f.categoryId), accountId: Number(accountId), frequency: f.frequency,
        // The start stays; only the next charge can be moved.
        ...(moved ? { newNextDate: toInstant(f.next) } : {}),
        startDate: item ? item.startDate : toInstant(f.startDate),
        endDate: f.endMode === 'date' ? toInstant(f.endDate) : null,
        totalOccurrences: f.endMode === 'count' ? Number(f.count) : null,
        description: f.notes.trim() || null, paymentMethod: item?.paymentMethod ?? null,
      }
      if (item) await updateRecurring(item.id, body)
      else await createRecurring(body)
      toast.success(item ? 'Recurrente actualizado' : 'Recurrente creado')
      await refresh()
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function act(kind: 'delete' | 'complete') {
    if (!item) return
    setBusy(true)
    try {
      if (kind === 'delete') await deleteRecurring(item.id)
      else await setRecurringStatus(item.id, 'Completed')
      toast.success(kind === 'delete' ? 'Recurrente eliminado' : 'Recurrente marcado como terminado')
      await refresh()
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }

  const total = f.endMode === 'count' && Number(f.count) > 0 ? Number(f.count) : Infinity
  const dates = nextDates(editing ? f.next : f.startDate, f.frequency, { until: f.endMode === 'date' ? f.endDate : '', left: total - (item?.occurrencesGenerated ?? 0) })
  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={editing ? 'Editar recurrente' : 'Nuevo recurrente'}
      footer={<>{editing && <Btn v="danger" disabled={busy} onClick={() => setAsking('delete')}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        {!editing && <Seg value={f.kind} onChange={kind => set({ kind, categoryId: '' })} options={[['expense', 'Gasto'], ['income', 'Ingreso']] as const} className="w-full [&>button]:flex-1" />}
        <Field label="Nombre"><Input aria-label="Nombre" autoFocus value={f.name} maxLength={100} onChange={e => set({ name: e.target.value })} invalid={!!errors.name} /><Err>{errors.name}</Err></Field>
        <Field label="Monto"><MoneyIn aria-label="Monto" value={f.amount} onChange={amount => set({ amount })} invalid={!!errors.amount} /><Err>{errors.amount}</Err></Field>
        <Field label="Cuenta"><Chips value={accountId} onChange={id => set({ accountId: id })} items={accountItems} /><Err>{errors.account}</Err></Field>
        <Field label="Categoría"><CategoryGrid value={f.categoryId} onChange={categoryId => set({ categoryId })} categories={categories.data ?? []} income={f.kind === 'income'} /><Err>{errors.category}</Err></Field>
        <Field label="Frecuencia">
          <Select aria-label="Frecuencia" value={f.frequency} onChange={e => set({ frequency: e.target.value as Form['frequency'] })}>
            {FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </Field>
        {editing ? (
          <Field label="Próximo cobro"><Input type="date" aria-label="Próximo cobro" value={f.next} onChange={e => set({ next: e.target.value })} /></Field>
        ) : (
          <Field label="Primer cobro"><Input type="date" aria-label="Primer cobro" value={f.startDate} onChange={e => set({ startDate: e.target.value })} /><Err>{errors.startDate}</Err></Field>
        )}
        <Field label="¿Cuándo termina?">
          <Seg value={f.endMode} onChange={(endMode: EndMode) => set({ endMode })} options={[['never', 'Nunca'], ['count', 'Tras N cuotas'], ['date', 'En una fecha']] as const} className="w-full [&>button]:flex-1" />
          {f.endMode === 'count' && <div className="mt-3"><Input inputMode="numeric" aria-label="Cuotas" placeholder="12" value={f.count} onChange={e => set({ count: e.target.value })} invalid={!!errors.count} /><Err>{errors.count}</Err></div>}
          {f.endMode === 'date' && <div className="mt-3"><Input type="date" aria-label="Último cobro" value={f.endDate} onChange={e => set({ endDate: e.target.value })} invalid={!!errors.endDate} /><Err>{errors.endDate}</Err></div>}
        </Field>
        {dates.length > 0 && item?.status !== 'Completed' && (
          <p className="text-[13px] text-mute" aria-label="Próximas fechas">Próximas fechas: <span className="font-semibold text-ink">{dates.map(d => fdate(d, { day: 'numeric', month: 'short', year: 'numeric' })).join(' · ')}</span></p>
        )}
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={500} onChange={e => set({ notes: e.target.value })} /></Field>
        {editing && item.status !== 'Completed' && <div><Btn size="sm" disabled={busy} onClick={() => setAsking('complete')}>Marcar como terminado</Btn></div>}
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking === 'delete'} onOpenChange={o => !o && setAsking(null)} title="¿Eliminar este recurrente?" body="Dejará de generar movimientos. Los que ya creó se quedan." ok="Eliminar" cancel="Cancelar" danger onOk={() => void act('delete')} />
      <Confirm open={asking === 'complete'} onOpenChange={o => !o && setAsking(null)} title="¿Marcar como terminado?" body="Dejará de generar movimientos y no podrás reanudarlo." ok="Marcar como terminado" cancel="Cancelar" onOk={() => void act('complete')} />
    </Sheet>
  )
}
