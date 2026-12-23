'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Bar, Btn, Card, Confirm, IconBtn, Pill, Sheet, usePdfExport } from '@/components/ui'
import { exportLoanStatementPdf } from '@/lib/api/pdf'
import { deleteLoan, deletePayment, forgiveLoan, markPaidOff, reopenLoan, restorePayment, type Installment, type Loan } from '@/lib/api/loans'
import { keys } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { loanDay } from '@/lib/loans'
import { money } from '@/lib/money'

type Ask = 'forgive' | 'delete' | null
const dateLong = (v: string | null) => (v ? fdate(loanDay(v), { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

function installmentState(i: Installment): { label: string; tone?: 'pos' | 'warn' | 'neg' } {
  if (i.isPaid) return { label: 'Pagada', tone: 'pos' }
  if (i.isOverdue) return { label: 'Vencida', tone: 'neg' }
  if (i.isPartiallyPaid) return { label: 'Parcial', tone: 'warn' }
  return { label: 'Pendiente' }
}

export function LoanDetail({ loan, close, onCollect, onEdit }: { loan: Loan; close: () => void; onCollect: () => void; onEdit: () => void }) {
  const qc = useQueryClient()
  const [ask, setAsk] = useState<Ask>(null)
  const pdf = usePdfExport()
  const [busy, setBusy] = useState(false)
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: keys.loans }), qc.invalidateQueries({ queryKey: keys.calendar })])
  const payments = [...loan.payments].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
  const active = loan.status === 'Active'

  async function run(task: () => Promise<unknown>, done: string, undo?: () => Promise<unknown>, closeAfter = false) {
    setBusy(true)
    try {
      await task()
      await refresh()
      toast.success(done, undo ? { duration: 8000, action: { label: 'Deshacer', onClick: () => void undo().then(refresh).catch(e => toast.error(e.message)) } } : undefined)
      if (closeAfter) close()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title={loan.contactName}
      footer={active && loan.balance > 0 ? <Btn v="primary" className="flex-1 sm:flex-none" onClick={onCollect}><Plus size={16} />Registrar cobro</Btn> : undefined}>
      <div className="flex flex-col gap-6">
        <div>
          <div className="flex items-center gap-2 flex-wrap text-mute text-[14px]">{loan.description ?? 'Préstamo'}{loan.status === 'PaidOff' && <Pill tone="pos">Pagado</Pill>}{loan.status === 'Forgiven' && <Pill>Condonado</Pill>}{active && loan.isOverdue && <Pill tone="neg">Vencido</Pill>}</div>
          <div className="num text-[28px] font-extrabold tracking-tight mt-1">{money(loan.balance)}</div>
          <div className="text-mute text-[13px]">por cobrar de {money(loan.totalOwed)}</div>
          <Bar value={loan.progressPercent / 100} tone="pos" className="mt-3" label={`${loan.progressPercent}% cobrado`} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-3"><div className="text-mute text-[12px] font-semibold">Prestado</div><div className="num font-extrabold">{money(loan.principalAmount)}</div></Card>
          <Card className="p-3"><div className="text-mute text-[12px] font-semibold">Interés</div><div className="num font-extrabold">{money(loan.interestAmount)}</div></Card>
          <Card className="p-3"><div className="text-mute text-[12px] font-semibold">Cobrado</div><div className="num font-extrabold">{money(loan.totalPaid)}</div></Card>
        </div>
        {loan.overpaymentAmount > 0 && <p className="text-[13px] text-warn">Cobraste {money(loan.overpaymentAmount)} de más.</p>}
        <p className="text-[13px] text-mute">Prestado el {dateLong(loan.startDate)}{!loan.installments.length && loan.dueDate ? ` · vence el ${dateLong(loan.dueDate)}` : ''}{loan.notes ? ` · ${loan.notes}` : ''}</p>
        {loan.installments.length > 0 && (
          <section aria-label="Cuotas">
            <h3 className="font-bold mb-2">Cuotas</h3>
            <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1" aria-hidden="true">
              {[...loan.installments].sort((a, b) => a.installmentNumber - b.installmentNumber).map(i => (
                <span key={i.id} className={`w-8 h-8 shrink-0 rounded-xl grid place-items-center text-[12px] font-bold ${i.isPaid ? 'bg-pos text-white' : i.isOverdue ? 'bg-neg text-white' : i.isPartiallyPaid ? 'bg-warn text-white' : 'bg-soft text-mute'}`}>{i.installmentNumber}</span>
              ))}
            </div>
            <ul className="bg-card rounded-2xl divide-y divide-line">
              {[...loan.installments].sort((a, b) => a.installmentNumber - b.installmentNumber).map(i => {
                const s = installmentState(i)
                return (
                  <li key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex-1 min-w-0"><div className="font-semibold text-[15px]">Cuota {i.installmentNumber}</div><div className="text-mute text-[12px]">{dateLong(i.dueDate)}</div></div>
                    <div className="text-right"><div className="num font-semibold text-[15px]">{money(i.expectedAmount)}</div><Pill tone={s.tone}>{s.label}</Pill></div>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <section aria-label="Cobros">
          <h3 className="font-bold mb-2">Cobros</h3>
          {payments.length ? (
            <ul className="bg-card rounded-2xl divide-y divide-line">
              {payments.map(p => (
                <li key={p.id} className="flex items-center gap-2 pl-4 pr-1 py-1.5">
                  <div className="flex-1 min-w-0"><div className="num font-semibold text-[15px]">{money(p.amount)}</div><div className="text-mute text-[12px] truncate">{dateLong(p.date)}{p.notes ? ` · ${p.notes}` : ''}</div></div>
                  <IconBtn label={`Eliminar cobro de ${money(p.amount)}`} disabled={busy} onClick={() => void run(() => deletePayment(p.id), 'Cobro eliminado', () => restorePayment(p.id))}><Trash2 size={16} /></IconBtn>
                </li>
              ))}
            </ul>
          ) : <p className="text-mute text-[14px]">Aún no hay cobros.</p>}
        </section>
        <div className="flex flex-wrap gap-2">
          {active
            ? <>
                <Btn size="sm" disabled={busy} onClick={() => void run(() => markPaidOff(loan.id), 'Préstamo marcado como pagado', () => reopenLoan(loan.id), true)}>Marcar como pagado</Btn>
                <Btn size="sm" disabled={busy} onClick={() => setAsk('forgive')}>Condonar</Btn>
              </>
            : <Btn size="sm" disabled={busy} onClick={() => void run(() => reopenLoan(loan.id), 'Préstamo reabierto', undefined, true)}>Reabrir</Btn>}
          <Btn size="sm" disabled={busy} onClick={onEdit}>Editar</Btn>
          <Btn size="sm" disabled={pdf.busy} onClick={() => void pdf.run(() => exportLoanStatementPdf(loan.contactName))}>{pdf.busy ? 'Generando…' : 'Estado de cuenta (PDF)'}</Btn>
          <Btn size="sm" v="danger" disabled={busy} onClick={() => setAsk('delete')}>Eliminar</Btn>
        </div>
      </div>
      {pdf.preview}
      <Confirm open={ask === 'forgive'} onOpenChange={o => !o && setAsk(null)} title={`¿Condonar lo que falta de ${loan.contactName}?`} body="Deja de contar como dinero por cobrar. Puedes reabrirlo después." ok="Condonar" cancel="Cancelar" danger onOk={() => void run(() => forgiveLoan(loan.id), 'Préstamo condonado', () => reopenLoan(loan.id), true)} />
      <Confirm open={ask === 'delete'} onOpenChange={o => !o && setAsk(null)} title="¿Eliminar este préstamo?" body="Dejará de aparecer, junto con sus cuotas y cobros. No se puede deshacer desde aquí." ok="Eliminar" cancel="Cancelar" danger onOk={() => void run(() => deleteLoan(loan.id), 'Préstamo eliminado', undefined, true)} />
    </Sheet>
  )
}
