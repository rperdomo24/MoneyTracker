'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, MoneyIn, Seg, Sheet, Switch } from '@/components/ui'
import { CategoryGrid } from '@/components/tx/category-grid'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { deleteBudget, saveBudget, type Budget, type BudgetUsage, type PaycheckPeriod } from '@/lib/api/budgets'
import { keys } from '@/lib/api/queries'
import { money, parseMoney } from '@/lib/money'

type Kind = 'expense' | 'income'
const PAYCHECK: readonly (readonly [PaycheckPeriod, string])[] = [['Both', 'Todo el mes'], ['FirstOnly', '1ª quincena'], ['SecondOnly', '2ª quincena']]

type Props = { year: number; month: number; rows: BudgetUsage[]; editing?: BudgetUsage; close: () => void }

export function BudgetForm({ year, month, rows, editing, close }: Props) {
  const qc = useQueryClient()
  const prev = editing?.budget
  const initial = { kind: (editing?.category.type === 'Income' ? 'income' : 'expense') as Kind, categoryId: prev ? String(prev.categoryId) : '', amount: prev ? prev.amount.toFixed(2) : '', includeChildren: prev?.includeChildren ?? false, rollover: prev?.rolloverEnabled ?? false, paycheck: prev?.paycheckPeriod ?? ('Both' as PaycheckPeriod) }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<{ category?: string; amount?: string }>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [unit, setUnit] = useState<'month' | 'half'>('month')
  const perHalf = unit === 'half' && f.paycheck === 'Both'
  // In cents, so doubling never adds a float tail.
  const monthly = (amount: number) => (Math.round(amount * 100) * (perHalf ? 2 : 1)) / 100
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  // New budgets go on categories without subcategories (the API refuses parents) that have no budget yet this month.
  const available = rows.filter(r => r.budget.id === 0 && !r.hasChildren).map(r => r.category)
  const hasChildren = editing?.hasChildren ?? false

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: keys.budgets }), qc.invalidateQueries({ queryKey: keys.dashboard })])
  const body = (categoryId: number, amount: number, base: Pick<Budget, 'includeChildren' | 'rolloverEnabled' | 'rolloverMode' | 'paycheckPeriod'>) => ({ categoryId, year, month, amount, ...base })

  async function save() {
    const amount = parseMoney(f.amount)
    const found: typeof errors = {}
    if (!f.categoryId) found.category = 'Elige una categoría'
    if (!amount || Number(amount) <= 0) found.amount = f.amount.trim() ? 'Usa un monto mayor que cero, por ejemplo 150.00' : 'Escribe un monto'
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      await saveBudget(body(Number(f.categoryId), monthly(Number(amount)), { includeChildren: f.includeChildren, rolloverEnabled: f.rollover, rolloverMode: prev?.rolloverMode ?? 'None', paycheckPeriod: f.paycheck }))
      toast.success(`Presupuesto de ${money(monthly(Number(amount)))} guardado`)
      await refresh()
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!prev) return
    setBusy(true)
    try {
      await deleteBudget(prev.id)
      // The deleted row is gone for good from the API's point of view; undoing creates it again with the same values.
      toast.success('Presupuesto eliminado', { duration: 8000, action: { label: 'Deshacer', onClick: () => void saveBudget(body(prev.categoryId, prev.amount, { includeChildren: prev.includeChildren, rolloverEnabled: prev.rolloverEnabled, rolloverMode: prev.rolloverMode, paycheckPeriod: prev.paycheckPeriod })).then(refresh).catch(e => toast.error(e.message)) } })
      await refresh()
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo eliminar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={editing ? `Presupuesto: ${editing.category.name}` : 'Nuevo presupuesto'}
      footer={<>{editing && <Btn v="danger" disabled={busy} onClick={() => void remove()}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        {!editing && (
          <>
            <Seg value={f.kind} onChange={kind => set({ kind, categoryId: '' })} options={[['expense', 'Gasto'], ['income', 'Ingreso']] as const} className="w-full [&>button]:flex-1" />
            <Field label="Categoría">
              <CategoryGrid value={f.categoryId} onChange={categoryId => set({ categoryId })} categories={available} income={f.kind === 'income'} />
              <Err>{errors.category}</Err>
            </Field>
          </>
        )}
        <Field label="Monto del presupuesto">
          {f.paycheck === 'Both' && <Seg value={unit} onChange={u => {
            // Switching keeps the same monthly budget, written the other way.
            const n = Number(parseMoney(f.amount) ?? 0)
            if (u !== unit && n > 0) set({ amount: (u === 'half' ? Math.round(n * 50) / 100 : (Math.round(n * 100) * 2) / 100).toFixed(2) })
            setUnit(u)
          }} options={[['month', 'Por mes'], ['half', 'Por quincena']] as const} className="w-full [&>button]:flex-1 mb-2" />}
          <MoneyIn aria-label="Monto" autoFocus value={f.amount} onChange={amount => set({ amount })} invalid={!!errors.amount} />
          <Err>{errors.amount}</Err>
          {perHalf && Number(parseMoney(f.amount) ?? 0) > 0 && <p className="text-[13px] text-mute mt-1" role="status">{money(monthly(Number(parseMoney(f.amount))))} al mes</p>}
        </Field>
        <Field label="Aplica a">
          <Seg value={f.paycheck} onChange={paycheck => set({ paycheck })} options={PAYCHECK} className="w-full [&>button]:flex-1" />
        </Field>
        {hasChildren && (
          <label className="flex items-center justify-between gap-3 text-[14px] font-semibold">Incluir el gasto de las subcategorías
            <Switch checked={f.includeChildren} onChange={() => set({ includeChildren: !f.includeChildren })} label="Incluir subcategorías" />
          </label>
        )}
        <label className="flex items-center justify-between gap-3 text-[14px] font-semibold">Arrastrar lo que sobre al mes siguiente
          <Switch checked={f.rollover} onChange={() => set({ rollover: !f.rollover })} label="Arrastrar lo que sobre" />
        </label>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
