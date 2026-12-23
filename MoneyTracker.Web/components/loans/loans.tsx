'use client'
import { Plus } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Async, Avatar, Bar, Btn, Card, Pill, Seg } from '@/components/ui'
import { useLoans, type Loan } from '@/lib/api/loans'
import { fdate, rel } from '@/lib/dates'
import { filterLoans, loanDay, nextInstallment, owedToYou, type LoanFilter } from '@/lib/loans'
import { money } from '@/lib/money'
import { LoanDetail } from './loan-detail'
import { LoanForm } from './loan-form'
import { PaymentForm } from './payment-form'

const FILTERS = [['active', 'Activos'], ['paid', 'Pagados'], ['forgiven', 'Condonados'], ['all', 'Todos']] as const
type View = { kind: 'new' } | { kind: 'detail'; id: number } | { kind: 'collect'; id: number; fromDetail: boolean }

export function Prestamos() {
  const query = useLoans()
  const [filter, setFilter] = useState<LoanFilter>('active')
  const collect = Number(useSearchParams()?.get('cobrar'))
  const [view, setView] = useState<View | null>(() => (collect ? { kind: 'collect', id: collect, fromDetail: false } : null))

  return (
    <div className="flex flex-col gap-5">
      <Async query={query}>
        {all => {
          const loans = filterLoans(all, filter)
          const current = view && view.kind !== 'new' ? all.find(l => l.id === view.id) : undefined
          return (
            <>
              <Card className="p-6 flex items-end justify-between gap-4 flex-wrap">
                <div><div className="text-mute font-semibold text-[14px]">Te deben</div><div className="num text-[34px] font-extrabold tracking-tight">{money(owedToYou(all))}</div></div>
                <Btn size="sm" v="primary" onClick={() => setView({ kind: 'new' })}><Plus size={15} />Préstamo</Btn>
              </Card>
              <Seg value={filter} onChange={setFilter} options={FILTERS} className="self-start" />
              {loans.length ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {loans.map(l => <LoanCard key={l.id} loan={l} onOpen={() => setView({ kind: 'detail', id: l.id })} onCollect={() => setView({ kind: 'collect', id: l.id, fromDetail: false })} />)}
                </div>
              ) : <Card className="p-8 text-center text-mute">{all.length ? 'Nada en esta lista.' : 'Aún no has registrado préstamos.'}</Card>}
              {view?.kind === 'new' && <LoanForm close={() => setView(null)} />}
              {view?.kind === 'detail' && current && <LoanDetail loan={current} close={() => setView(null)} onCollect={() => setView({ kind: 'collect', id: current.id, fromDetail: true })} />}
              {view?.kind === 'collect' && current && <PaymentForm loan={current} close={() => setView(view.fromDetail ? { kind: 'detail', id: current.id } : null)} />}
            </>
          )
        }}
      </Async>
    </div>
  )
}

function LoanCard({ loan: l, onOpen, onCollect }: { loan: Loan; onOpen: () => void; onCollect: () => void }) {
  const next = nextInstallment(l)
  const active = l.status === 'Active'
  const nextDay = next ? loanDay(next.dueDate) : ''
  return (
    <Card className="p-5">
      <button type="button" aria-label={`Ver préstamo de ${l.contactName}`} onClick={onOpen} className="w-full flex items-center gap-3 text-left">
        <Avatar name={l.contactName} size={44} />
        <div className="flex-1 min-w-0">
          <div className="font-bold truncate flex items-center gap-2">{l.contactName}{l.status === 'PaidOff' && <Pill tone="pos">Pagado</Pill>}{l.status === 'Forgiven' && <Pill>Condonado</Pill>}{active && l.isOverdue && <Pill tone="neg">Vencido</Pill>}</div>
          <div className="text-mute text-[13px] truncate">{l.description ?? 'Préstamo'}</div>
        </div>
        <div className="num font-bold">{money(l.balance)}</div>
      </button>
      {active && next && nextDay && (
        <div className={`mt-4 rounded-2xl p-4 ${next.isOverdue ? 'bg-warn/12' : 'bg-soft'}`}>
          <div className="text-[13px] text-mute font-semibold">Próxima cuota · {rel(nextDay)}</div>
          <div className="flex items-center justify-between mt-0.5"><span className="num font-bold">{money(next.pendingAmount)}</span><span className="text-[13px] text-mute">{fdate(nextDay, { day: 'numeric', month: 'short' })}</span></div>
        </div>
      )}
      <Bar value={l.progressPercent / 100} tone="pos" className="mt-4" label={`${l.progressPercent}% cobrado`} />
      <div className="flex justify-between text-[13px] text-mute mt-2 num"><span>{money(l.totalPaid)} cobrado</span><span>{money(l.balance)} pendiente</span></div>
      {active && l.balance > 0 && <Btn v="primary" className="w-full mt-4" onClick={onCollect}>Registrar cobro</Btn>}
    </Card>
  )
}
