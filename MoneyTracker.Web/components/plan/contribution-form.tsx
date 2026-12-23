'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, DateIn, Err, Field, Input, MoneyIn, Sheet } from '@/components/ui'
import { AccountPick } from '@/components/tx/account-pick'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { addContribution, updateContribution, type Contribution, type Goal } from '@/lib/api/goals'
import { api } from '@/lib/api/client'
import { keys, send, useAccounts } from '@/lib/api/queries'
import { useAccountUsage } from '@/lib/api/usage'
import { today } from '@/lib/dates'
import { goalDay, validateContribution, type ContributionErrors } from '@/lib/goals'
import { money, parseMoney } from '@/lib/money'

// Records money set aside for a goal. It only moves money between accounts when asked to ("Sale de").
export function ContributionForm({ goal, contribution, close }: { goal: Goal; contribution?: Contribution; close: () => void }) {
  const qc = useQueryClient()
  const initial = { amount: contribution ? contribution.amount.toFixed(2) : goal.contributionReminderAmount?.toFixed(2) ?? '', date: contribution ? goalDay(contribution.date) : today(), notes: contribution?.notes ?? '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<ContributionErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const accounts = useAccounts().data ?? []
  const usage = useAccountUsage()
  const [move, setMove] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  // Once the transfer exists, a retry must only record the contribution.
  const [moved, setMoved] = useState(false)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  // What the goal will hold once saved (an edit replaces the old amount).
  const typed = Number(parseMoney(f.amount) ?? 0)
  const after = goal.currentAmount - (contribution?.amount ?? 0) + typed

  async function save() {
    const found = validateContribution(f.amount, f.date)
    if (Object.keys(found).length) return setErrors(found)
    if (move && (!from || !to)) return setServerError('Elige de qué cuenta sale y en cuál se guarda.')
    setBusy(true)
    try {
      const amount = Number(parseMoney(f.amount))
      const body = { goalId: goal.id, amount, date: `${f.date}T00:00:00`, notes: f.notes.trim() || null, ...(contribution ? { linkedTransactionId: contribution.linkedTransactionId ?? null } : {}) }
      if (move && !moved) {
        await send(api.POST('/api/v1/transactions/transfers', { body: { fromAccountId: Number(from), toAccountId: Number(to), amount, date: body.date, description: `Aporte a ${goal.name}` } }))
        setMoved(true)
        await Promise.all([qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.transactions }), qc.invalidateQueries({ queryKey: keys.dashboard })])
      }
      if (contribution) await updateContribution(contribution.id, body)
      else await addContribution(body)
      toast.success(contribution ? 'Aporte actualizado' : `${money(amount)} aportados a ${goal.name}`)
      await qc.invalidateQueries({ queryKey: keys.goals })
      close()
    } catch (e) {
      const why = e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.'
      setServerError(move ? `${why} Si la transferencia ya aparece en Movimientos, "Guardar" solo anota el aporte.` : why)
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
        <Field label="Fecha"><DateIn label="Fecha" value={f.date} onChange={v => set({ date: v })} /><Err>{errors.date}</Err></Field>
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={255} onChange={e => set({ notes: e.target.value })} /></Field>
        {!contribution && (
          <label className="flex items-center gap-2 text-[14px] font-semibold"><input type="checkbox" checked={move} disabled={moved} onChange={e => { setMove(e.target.checked); setServerError('') }} className="w-4 h-4 accent-brand" />Mover el dinero entre mis cuentas</label>
        )}
        {move && (
          <>
            <Field label="Sale de"><AccountPick label="Sale de" value={from} onChange={setFrom} accounts={accounts} usage={usage} exclude={to} /></Field>
            <Field label="Se guarda en"><AccountPick label="Se guarda en" value={to} onChange={setTo} accounts={accounts} usage={usage} exclude={from} /></Field>
          </>
        )}
        <p className="text-[13px] text-mute">{move ? 'Se crea una transferencia (no cuenta como gasto) y se anota el aporte.' : 'Se anota en la meta sin descontar de ninguna cuenta.'}</p>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
