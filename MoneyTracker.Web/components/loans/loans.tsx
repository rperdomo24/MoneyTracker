'use client'
import { Plus } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Async, Avatar, Bar, Btn, Card, Pill, Seg, Sheet } from '@/components/ui'
import { useLoans, type Loan } from '@/lib/api/loans'
import { fdate, rel } from '@/lib/dates'
import { filterLoans, loanDay, nextInstallment, owedToYou, type LoanFilter } from '@/lib/loans'
import { money } from '@/lib/money'
import { LoanDetail } from './loan-detail'
import { LoanForm } from './loan-form'
import { PaymentForm } from './payment-form'

const FILTERS = [['active', 'Activos'], ['paid', 'Pagados'], ['forgiven', 'Condonados'], ['all', 'Todos']] as const
type View = { kind: 'new' } | { kind: 'choose' } | { kind: 'detail'; id: number } | { kind: 'edit'; id: number } | { kind: 'collect'; id: number; fromDetail: boolean }

export function Prestamos() {
  const query = useLoans()
  const [filter, setFilter] = useState<LoanFilter>('active')
  // ?cobrar=<id> opens that loan's payment; any other value lets you choose who is paying.
  const param = useSearchParams()?.get('cobrar') ?? null
  const router = useRouter()
  const pathname = usePathname()
  const fromParam = (p: string | null): View | null => (!p ? null : Number(p) ? { kind: 'collect', id: Number(p), fromDetail: false } : { kind: 'choose' })
  const [view, setView] = useState<View | null>(() => fromParam(param))
  const [seen, setSeen] = useState(param)
  if (param !== seen) { setSeen(param); if (param) setView(fromParam(param)) }
  const close = () => { setView(null); if (param) router.replace(pathname, { scroll: false }) }

  return (
    <div className="flex flex-col gap-5">
      <Async query={query}>
        {all => {
          const loans = filterLoans(all, filter)
          const due = all.filter(l => l.status === 'Active' && l.balance > 0)
          // With a single loan to collect there is nothing to choose.
          const shown: View | null = view?.kind === 'choose' && due.length === 1 ? { kind: 'collect', id: due[0]!.id, fromDetail: false } : view
          const current = shown && shown.kind !== 'new' && shown.kind !== 'choose' ? all.find(l => l.id === shown.id) : undefined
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
              {shown?.kind === 'new' && <LoanForm close={close} />}
              {shown?.kind === 'detail' && current && <LoanDetail loan={current} close={close} onCollect={() => setView({ kind: 'collect', id: current.id, fromDetail: true })} onEdit={() => setView({ kind: 'edit', id: current.id })} />}
              {shown?.kind === 'edit' && current && <LoanForm loan={current} close={() => setView({ kind: 'detail', id: current.id })} />}
              {shown?.kind === 'collect' && current && <PaymentForm loan={current} close={() => (shown.fromDetail ? setView({ kind: 'detail', id: current.id }) : close())} />}
              {shown?.kind === 'choose' && (
                <Sheet open onOpenChange={o => { if (!o) close() }} title="¿Quién te paga?">
                  {due.length ? (
                    <Card className="p-1.5">{due.map(l => (
                      <button key={l.id} type="button" onClick={() => setView({ kind: 'collect', id: l.id, fromDetail: false })} className="w-full flex items-center gap-3 p-2.5 rounded-2xl text-left hover:bg-soft/70">
                        <Avatar name={l.contactName} size={38} /><span className="flex-1 min-w-0 font-semibold truncate">{l.contactName}</span><span className="num font-bold">{money(l.balance)}</span>
                      </button>
                    ))}</Card>
                  ) : <p className="text-mute text-center py-8">No tienes préstamos por cobrar.</p>}
                </Sheet>
              )}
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
      {l.installments.length > 0 ? (
        <div className="mt-4">
          <div className="flex gap-1" aria-hidden="true">
            {[...l.installments].sort((a, b) => a.installmentNumber - b.installmentNumber).map(i => <span key={i.id} className={`h-2 flex-1 rounded-full ${i.isPaid ? 'bg-pos' : i.isOverdue ? 'bg-neg' : i.isPartiallyPaid ? 'bg-warn' : 'bg-soft'}`} />)}
          </div>
          {next && active && <div className="text-[13px] font-semibold mt-1.5">Cuota {next.installmentNumber} de {l.installments.length}</div>}
        </div>
      ) : <Bar value={l.progressPercent / 100} tone="pos" className="mt-4" label={`${l.progressPercent}% cobrado`} />}
      <div className="flex justify-between text-[13px] text-mute mt-2 num"><span>{money(l.totalPaid)} cobrado</span><span>{money(l.balance)} pendiente</span></div>
      {active && l.balance > 0 && <Btn v="primary" className="w-full mt-4" onClick={onCollect}>Registrar cobro</Btn>}
    </Card>
  )
}
