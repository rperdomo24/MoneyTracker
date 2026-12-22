'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, MoneyIn, Sheet } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { addPayment, type Loan } from '@/lib/api/loans'
import { keys } from '@/lib/api/queries'
import { today } from '@/lib/dates'
import { nextInstallment, toDateTime, validatePayment } from '@/lib/loans'
import { money, parseMoney } from '@/lib/money'

// Records a collection on the loan. It does not create an income in any account: the API only keeps the payment.
export function PaymentForm({ loan, close }: { loan: Loan; close: () => void }) {
  const qc = useQueryClient()
  const next = nextInstallment(loan)
  const suggested = Math.min(next ? next.pendingAmount : loan.balance, loan.balance)
  const initial = { amount: suggested > 0 ? suggested.toFixed(2) : '', date: today(), notes: '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  async function save() {
    const found = validatePayment(f.amount, f.date, loan.balance)
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      const amount = Number(parseMoney(f.amount))
      await addPayment({ loanId: loan.id, amount, date: toDateTime(f.date), notes: f.notes.trim() || null })
      toast.success(`${money(amount)} cobrados a ${loan.contactName}`)
      await Promise.all([qc.invalidateQueries({ queryKey: keys.loans }), qc.invalidateQueries({ queryKey: keys.calendar })])
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={`Cobro de ${loan.contactName}`}
      footer={<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Registrar cobro</Btn>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <p className="text-[14px] text-mute">Falta cobrar <span className="num font-bold text-ink">{money(loan.balance)}</span>.</p>
        <Field label="Monto"><MoneyIn aria-label="Monto" autoFocus value={f.amount} onChange={amount => set({ amount })} invalid={!!errors.amount} /><Err>{errors.amount}</Err></Field>
        <Field label="Fecha"><Input type="date" aria-label="Fecha" value={f.date} onChange={e => set({ date: e.target.value })} /><Err>{errors.date}</Err></Field>
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={255} onChange={e => set({ notes: e.target.value })} /></Field>
        <p className="text-[13px] text-mute">Se anota en el préstamo sin sumar a ninguna cuenta.</p>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
