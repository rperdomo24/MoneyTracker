'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, MoneyIn, Sheet } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createGoal, updateGoal, type Goal } from '@/lib/api/goals'
import { keys } from '@/lib/api/queries'
import { parseMoney } from '@/lib/money'
import { cx } from '@/lib/cx'
import { GOAL_COLORS, goalDay, validateGoal, type GoalErrors, type GoalForm as Form } from '@/lib/goals'

export function GoalForm({ goal, close }: { goal?: Goal; close: () => void }) {
  const qc = useQueryClient()
  const initial: Form = { name: goal?.name ?? '', target: goal ? goal.targetAmount.toFixed(2) : '', date: goalDay(goal?.targetDate ?? null), color: goal?.color ?? GOAL_COLORS[0], notes: goal?.notes ?? '', day: String(goal?.contributionReminderDay ?? ''), amount: goal?.contributionReminderAmount?.toFixed(2) ?? '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<GoalErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Form>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  async function save() {
    const found = validateGoal(f)
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      const body = {
        name: f.name.trim(), targetAmount: Number(parseMoney(f.target)), color: f.color, notes: f.notes.trim() || null,
        // a date-only value goes as midnight; the API keeps it as typed
        targetDate: f.date ? `${f.date}T00:00:00` : null,
        contributionReminderDay: f.day ? Number(f.day) : null, contributionReminderAmount: f.amount?.trim() ? Number(parseMoney(f.amount)) : null,
      }
      if (goal) await updateGoal(goal.id, body)
      else await createGoal(body)
      toast.success(goal ? 'Meta actualizada' : 'Meta creada')
      await qc.invalidateQueries({ queryKey: keys.goals })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={goal ? 'Editar meta' : 'Nueva meta'}
      footer={<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Nombre"><Input aria-label="Nombre" autoFocus value={f.name} maxLength={100} onChange={e => set({ name: e.target.value })} invalid={!!errors.name} /><Err>{errors.name}</Err></Field>
        <Field label="¿Cuánto quieres juntar?"><MoneyIn aria-label="Monto" value={f.target} onChange={target => set({ target })} invalid={!!errors.target} /><Err>{errors.target}</Err></Field>
        <Field label="Fecha límite (opcional)">
          <div className="flex gap-2"><Input type="date" aria-label="Fecha límite" value={f.date} onChange={e => set({ date: e.target.value })} />{f.date && <Btn v="ghost" onClick={() => set({ date: '' })}>Quitar</Btn>}</div>
          <Err>{errors.date}</Err>
        </Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {GOAL_COLORS.map(c => (
              <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={f.color === c} onClick={() => set({ color: c })} style={{ background: c }}
                className={cx('w-9 h-9 rounded-full', f.color === c && 'ring-2 ring-offset-2 ring-ink ring-offset-bg')} />
            ))}
          </div>
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Recordarme el día (opcional)"><Input inputMode="numeric" aria-label="Día del recordatorio" placeholder="Ej. 15" maxLength={2} value={f.day} onChange={e => set({ day: e.target.value })} invalid={!!errors.day} /><Err>{errors.day}</Err></Field>
          <Field label="Cuánto aportar (opcional)"><MoneyIn aria-label="Monto del recordatorio" value={f.amount ?? ''} onChange={amount => set({ amount })} invalid={!!errors.amount} /><Err>{errors.amount}</Err></Field>
        </div>
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={500} onChange={e => set({ notes: e.target.value })} /></Field>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
