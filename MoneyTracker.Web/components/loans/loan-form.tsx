'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, MoneyIn, PctIn, Select, Sheet, Switch } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createLoan, updateLoan, type Loan } from '@/lib/api/loans'
import { keys } from '@/lib/api/queries'
import { today } from '@/lib/dates'
import { FREQUENCIES, interestOf, toDateTime, loanDay, validateLoan, type LoanErrors, type LoanForm as Form } from '@/lib/loans'
import { money, parseMoney } from '@/lib/money'

// A loan you made to someone. Installments can be rewritten or added, never removed.
export function LoanForm({ loan, close }: { loan?: Loan; close: () => void }) {
  const qc = useQueryClient()
  const initial: Form = loan
    ? { name: loan.contactName, what: loan.description ?? '', amount: loan.principalAmount.toFixed(2), rate: String(loan.interestRate || ''), plan: !!loan.numberOfInstallments, count: String(loan.numberOfInstallments ?? ''), first: loanDay(loan.firstPaymentDate), frequency: loan.paymentFrequency ?? 'Monthly', start: loanDay(loan.startDate), notes: loan.notes ?? '', due: loanDay(loan.dueDate) }
    : { name: '', what: '', amount: '', rate: '', plan: false, count: '', first: '', frequency: 'Monthly', start: today(), notes: '', due: '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState<LoanErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Form>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  const principal = Number(parseMoney(f.amount) ?? 0)
  const rate = Number(f.rate) || 0
  const total = principal + interestOf(principal, rate)

  async function save() {
    const found = validateLoan(f)
    if (Object.keys(found).length) return setErrors(found)
    if (loan?.numberOfInstallments && Number(f.count) < loan.numberOfInstallments) return setErrors({ count: `No puedes bajar de ${loan.numberOfInstallments} cuotas.` })
    setBusy(true)
    try {
      const due = !f.plan && f.due ? toDateTime(f.due) : null
      const body = {
        contactName: f.name.trim(), description: f.what.trim() || null, principalAmount: principal, interestRate: rate,
        numberOfInstallments: f.plan ? Number(f.count) : null, firstPaymentDate: f.plan ? toDateTime(f.first) : null, paymentFrequency: f.plan ? f.frequency : null,
        startDate: toDateTime(f.start), dueDate: due, notes: f.notes.trim() || null,
      }
      // An unchanged day keeps the stored value: a different time of day would rewrite the installments.
      if (loan) await updateLoan({
        ...loan, ...body,
        startDate: f.start === loanDay(loan.startDate) ? loan.startDate : body.startDate,
        firstPaymentDate: f.plan && f.first === loanDay(loan.firstPaymentDate) ? loan.firstPaymentDate : body.firstPaymentDate,
        dueDate: f.plan || f.due === loanDay(loan.dueDate) ? loan.dueDate : due,
      })
      else await createLoan(body)
      toast.success(loan ? 'Préstamo actualizado' : 'Préstamo creado')
      await Promise.all([qc.invalidateQueries({ queryKey: keys.loans }), qc.invalidateQueries({ queryKey: keys.calendar })])
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={loan ? 'Editar préstamo' : 'Nuevo préstamo'}
      footer={<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="¿A quién le prestas?"><Input aria-label="Nombre" autoFocus value={f.name} maxLength={100} onChange={e => set({ name: e.target.value })} invalid={!!errors.name} /><Err>{errors.name}</Err></Field>
        <Field label="¿Para qué? (opcional)"><Input aria-label="Motivo" value={f.what} maxLength={200} onChange={e => set({ what: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Monto"><MoneyIn aria-label="Monto" value={f.amount} onChange={amount => set({ amount })} invalid={!!errors.amount} /><Err>{errors.amount}</Err></Field>
          <Field label="Interés total"><PctIn value={f.rate} onChange={rate => set({ rate })} invalid={!!errors.rate} /><Err>{errors.rate}</Err></Field>
        </div>
        {/* The line keeps its height so the form does not jump while typing the amount. */}
        <p className="text-[14px] text-mute min-h-[21px]">{principal > 0 && <>Te deberán <span className="num font-bold text-ink">{money(total)}</span> en total.</>}</p>
        <Field label="Fecha del préstamo"><Input type="date" aria-label="Fecha del préstamo" value={f.start} onChange={e => set({ start: e.target.value })} /><Err>{errors.start}</Err></Field>
        <div className="flex items-center justify-between gap-3 font-semibold">Pagar en cuotas<Switch checked={f.plan} onChange={() => { if (!loan?.numberOfInstallments) set({ plan: !f.plan }) }} label="Pagar en cuotas" /></div>
        {f.plan && (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Cuotas"><Input inputMode="numeric" aria-label="Cuotas" placeholder="6" value={f.count} onChange={e => set({ count: e.target.value })} invalid={!!errors.count} /><Err>{errors.count}</Err></Field>
              <Field label="Frecuencia"><Select aria-label="Frecuencia" value={f.frequency} onChange={e => set({ frequency: e.target.value as Form['frequency'] })}>{FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            </div>
            <Field label="Primera cuota"><Input type="date" aria-label="Primera cuota" value={f.first} onChange={e => set({ first: e.target.value })} /><Err>{errors.first}</Err></Field>
          </div>
        )}
        {loan?.numberOfInstallments ? <p className="text-[13px] text-mute">Si cambias el monto, el interés o las fechas, las cuotas se recalculan. Se pueden agregar, no quitar.</p> : null}
        {!f.plan && <Field label="Vence (opcional)"><Input type="date" aria-label="Vence" value={f.due} onChange={e => set({ due: e.target.value })} invalid={!!errors.due} /><Err>{errors.due}</Err></Field>}
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={500} onChange={e => set({ notes: e.target.value })} /></Field>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
