'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Input, Sheet } from '@/components/ui'
import { getProposal, saveBudget, type Proposal, type ProposalLine } from '@/lib/api/budgets'
import { keys } from '@/lib/api/queries'
import { money } from '@/lib/money'

const creatable = (l: ProposalLine) => l.canCreate && l.existing === null

export function BudgetProposalSheet({ close }: { close: () => void }) {
  const q = useQuery({ queryKey: [...keys.budgets, 'proposal'], queryFn: getProposal, retry: false })
  if (q.data) return <Body data={q.data} close={close} />
  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title="Presupuesto propuesto">
      {q.isError ? <Err>{q.error.message}</Err> : <p className="text-mute" role="status">Calculando…</p>}
    </Sheet>
  )
}

function Body({ data, close }: { data: Proposal; close: () => void }) {
  const qc = useQueryClient()
  // Only what was touched; everything else keeps the proposal.
  const [off, setOff] = useState<ReadonlySet<number>>(new Set())
  const [typed, setTyped] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const amountOf = (l: ProposalLine) => Number((typed[l.categoryId] ?? String(l.proposed)).replace(',', '.'))
  const chosen = data.lines.filter(l => creatable(l) && !off.has(l.categoryId))
  // What the month would cost: the budget that already exists, or the amount about to be created.
  const total = data.lines.reduce((sum, l) => sum + (l.existing ?? (off.has(l.categoryId) ? l.proposed : amountOf(l) || 0)), 0)
  const left = data.income - total
  const toggle = (id: number) => setOff(s => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n })

  async function create() {
    if (chosen.some(l => !(amountOf(l) > 0))) return setError('Revisa los montos marcados.')
    setBusy(true)
    let made = 0
    try {
      for (const l of chosen) {
        await saveBudget({ categoryId: l.categoryId, year: data.year, month: data.month, amount: amountOf(l), includeChildren: false, rolloverEnabled: false, rolloverMode: 'None', paycheckPeriod: 'Both' })
        made++
      }
      toast.success(`${made} ${made === 1 ? 'presupuesto creado' : 'presupuestos creados'}`)
      close()
    } catch (e) {
      setError(`Se crearon ${made}. ${e instanceof Error ? e.message : 'No se pudo completar.'}`)
    } finally {
      setBusy(false)
      await qc.invalidateQueries({ queryKey: keys.budgets })
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title="Presupuesto propuesto"
      footer={<Btn v="primary" disabled={busy || !chosen.length} onClick={() => void create()} className="flex-1 sm:flex-none">Crear {chosen.length} {chosen.length === 1 ? 'presupuesto' : 'presupuestos'}</Btn>}>
      <div className="flex flex-col gap-3 text-[14px]">
        <p className="text-mute">Basado en {data.monthsUsed === 1 ? 'el último mes completo' : `los últimos ${data.monthsUsed} meses completos`}.{data.monthsUsed < 3 && ' Con menos de 3, tómalo como preliminar.'}</p>
        <p className="font-semibold">{data.incomeIsEstimate ? 'Ingreso (tu mes más bajo)' : 'Ingreso fijo'}: <span className="num">{money(data.income)}</span></p>
        <p className={`font-semibold ${left < 0 ? 'text-neg' : 'text-pos'}`} role="status">Gastos propuestos <span className="num">{money(total)}</span> · {left < 0 ? 'te faltan' : 'te quedan'} <span className="num">{money(Math.abs(left))}</span></p>
        {data.cardDebt > 0 && <p className="text-mute">Debes <span className="num">{money(data.cardDebt)}</span> en tarjetas; no está incluido arriba.</p>}
        <ul className="flex flex-col divide-y divide-line">
          {data.lines.map(l => (
            <li key={l.categoryId} className="flex items-center gap-3 py-2">
              <input type="checkbox" className="w-5 h-5 accent-[var(--color-brand2)]" aria-label={`Crear ${l.name}`} disabled={!creatable(l)} checked={creatable(l) && !off.has(l.categoryId)} onChange={() => toggle(l.categoryId)} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{l.name}</div>
                <div className="text-mute text-[12px]">Gastas <span className="num">{money(l.average)}</span> al mes{l.nonMonthly ? ' · no es mensual: apartar' : ''}{l.existing !== null ? ' · ya tiene presupuesto' : !l.canCreate ? ' · categoría con subcategorías o del sistema' : ''}</div>
              </div>
              {creatable(l)
                ? <div className="w-24"><Input aria-label={`Monto de ${l.name}`} inputMode="decimal" value={typed[l.categoryId] ?? String(l.proposed)} onChange={e => { setTyped(t => ({ ...t, [l.categoryId]: e.target.value })); setError('') }} /></div>
                : <span className="num font-bold">{money(l.existing ?? l.proposed)}</span>}
            </li>
          ))}
        </ul>
        <Err>{error}</Err>
      </div>
    </Sheet>
  )
}
