'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Confirm, Err, Field, Input, Select, Sheet, Switch } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createReminder, deleteReminder, updateReminder, type Reminder } from '@/lib/api/calendar'
import { keys } from '@/lib/api/queries'
import { cx } from '@/lib/cx'
import { validateReminder, type ReminderErrors, type ReminderForm as Form } from '@/lib/calendar'
import { GOAL_COLORS } from '@/lib/goals'
import { FREQUENCIES, recurringDay, toInstant } from '@/lib/recurring'

export function ReminderFormSheet({ reminder, day, close }: { reminder?: Reminder; day: string; close: () => void }) {
  const qc = useQueryClient()
  const initial: Form = {
    title: reminder?.title ?? '', date: reminder ? recurringDay(reminder.date) : day, notes: reminder?.notes ?? '', color: reminder?.color ?? GOAL_COLORS[0],
    repeat: reminder?.isRecurring ?? false, frequency: reminder?.recurrenceFrequency ?? 'Monthly', until: recurringDay(reminder?.recurrenceEndDate ?? null),
  }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<ReminderErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const set = (patch: Partial<Form>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: keys.calendar })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }

  function save() {
    const found = validateReminder(f)
    if (Object.keys(found).length) return setErrors(found)
    const body = {
      title: f.title.trim(), date: toInstant(f.date), notes: f.notes.trim() || null, color: f.color,
      isRecurring: f.repeat, recurrenceFrequency: f.repeat ? f.frequency : null, recurrenceEndDate: f.repeat && f.until ? toInstant(f.until) : null,
    }
    return run(() => (reminder ? updateReminder(reminder.id, body) : createReminder(body)), reminder ? 'Recordatorio actualizado' : 'Recordatorio creado')
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={reminder ? 'Editar recordatorio' : 'Nuevo recordatorio'}
      footer={<>{reminder && <Btn v="danger" disabled={busy} onClick={() => setAsking(true)}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Título"><Input aria-label="Título" autoFocus value={f.title} maxLength={100} onChange={e => set({ title: e.target.value })} invalid={!!errors.title} /><Err>{errors.title}</Err></Field>
        <Field label="Fecha"><Input type="date" aria-label="Fecha" value={f.date} onChange={e => set({ date: e.target.value })} /><Err>{errors.date}</Err></Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {GOAL_COLORS.map(c => (
              <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={f.color === c} onClick={() => set({ color: c })} style={{ background: c }}
                className={cx('w-9 h-9 rounded-full', f.color === c && 'ring-2 ring-offset-2 ring-ink ring-offset-bg')} />
            ))}
          </div>
        </Field>
        <div className="flex items-center justify-between gap-3 font-semibold">Se repite<Switch checked={f.repeat} onChange={() => set({ repeat: !f.repeat })} label="Se repite" /></div>
        {f.repeat && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Frecuencia"><Select aria-label="Frecuencia" value={f.frequency} onChange={e => set({ frequency: e.target.value as Form['frequency'] })}>{FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <Field label="Hasta (opcional)"><Input type="date" aria-label="Hasta" value={f.until} onChange={e => set({ until: e.target.value })} invalid={!!errors.until} /><Err>{errors.until}</Err></Field>
          </div>
        )}
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={500} onChange={e => set({ notes: e.target.value })} /></Field>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking} onOpenChange={setAsking} title="¿Eliminar este recordatorio?" body="Dejará de aparecer en el calendario, también las repeticiones." ok="Eliminar" cancel="Cancelar" danger onOk={() => void run(() => deleteReminder(reminder!.id), 'Recordatorio eliminado')} />
    </Sheet>
  )
}
