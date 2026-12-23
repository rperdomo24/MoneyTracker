'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, MoneyIn, Sheet } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { addContribution, updateContribution, type Contribution, type Goal } from '@/lib/api/goals'
import { keys } from '@/lib/api/queries'
import { today } from '@/lib/dates'
import { goalDay, validateContribution, type ContributionErrors } from '@/lib/goals'
import { money, parseMoney } from '@/lib/money'

// Records money set aside for a goal. It does not move money between accounts: the API only keeps the record.
export function ContributionForm({ goal, contribution, close }: { goal: Goal; contribution?: Contribution; close: () => void }) {
  const qc = useQueryClient()
  const initial = { amount: contribution ? contribution.amount.toFixed(2) : goal.contributionReminderAmount?.toFixed(2) ?? '', date: contribution ? goalDay(contribution.date) : today(), notes: contribution?.notes ?? '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<ContributionErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  // What the goal will hold once saved (an edit replaces the old amount).
  const typed = Number(parseMoney(f.amount) ?? 0)
  const after = goal.currentAmount - (contribution?.amount ?? 0) + typed

  async function save() {
    const found = validateContribution(f.amount, f.date)
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      const amount = Number(parseMoney(f.amount))
      const body = { goalId: goal.id, amount, date: `${f.date}T00:00:00`, notes: f.notes.trim() || null, ...(contribution ? { linkedTransactionId: contribution.linkedTransactionId ?? null } : {}) }
      if (contribution) await updateContribution(contribution.id, body)
      else await addContribution(body)
      toast.success(contribution ? 'Aporte actualizado' : `${money(amount)} aportados a ${goal.name}`)
      await qc.invalidateQueries({ queryKey: keys.goals })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={contribution ? 'Editar aporte' : `Aportar a ${goal.name}`}
      footer={<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Monto"><MoneyIn aria-label="Monto" autoFocus value={f.amount} onChange={amount => set({ amount })} invalid={!!errors.amount} /><Err>{errors.amount}</Err></Field>
        {typed > 0 && <p className="text-[14px] -mt-3" role="status">Quedará en <b className="num">{money(after)}</b> de <span className="num">{money(goal.targetAmount)}</span>{goal.targetAmount > 0 && <> ({Math.floor((after / goal.targetAmount) * 100)}%)</>}{after >= goal.targetAmount ? ' · meta alcanzada' : ''}</p>}
        <Field label="Fecha"><Input type="date" aria-label="Fecha" value={f.date} onChange={e => set({ date: e.target.value })} /><Err>{errors.date}</Err></Field>
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={255} onChange={e => set({ notes: e.target.value })} /></Field>
        <p className="text-[13px] text-mute">Se anota en la meta sin descontar de ninguna cuenta.</p>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
