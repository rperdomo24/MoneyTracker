'use client'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Async, Btn, Card, Pill } from '@/components/ui'
import { useBenefits, type Benefit } from '@/lib/api/benefits'
import { useDashboardSummary } from '@/lib/api/dashboard'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { useAccounts } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { groupAccounts, typeName } from '@/lib/accounts'
import { rateLabel } from '@/lib/benefits'
import { money } from '@/lib/money'
import { AccountFormSheet } from './account-form'
import { AdjustBalanceSheet } from './adjust-balance'

type Sheet = { kind: 'form'; account?: Account } | { kind: 'adjust'; account: Account } | null

function AccountCard({ a, benefits, onEdit, onAdjust }: { a: Account; benefits: Benefit[]; onEdit: () => void; onAdjust: () => void }) {
  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const credit = a.type === 'Credit'
  const balance = a.currentBalance ?? 0
  return (
    <Card className={`p-5 flex flex-col gap-4 ${a.isHidden ? 'opacity-70' : ''}`}>
      <Link href={`/cuentas/${a.id}`} aria-label={`Ver ${a.name}`} className="flex items-center gap-3">
        <span className="grid place-items-center w-11 h-11 rounded-2xl shrink-0 text-white bg-brand2" style={{ background: a.color || undefined }} aria-hidden="true"><Icon size={20} /></span>
        <span className="flex-1 min-w-0">
          <span className="block font-bold truncate">{a.name}</span>
          <span className="block text-mute text-[13px] truncate">{[a.bankName, typeName(a.type)].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="text-right"><span className="block text-mute text-[12px]">{credit ? 'Deuda' : 'Saldo'}</span><span className="num font-extrabold text-[18px]">{money(credit ? Math.max(0, -balance) : balance)}</span></span>
      </Link>
      <div className="flex flex-wrap gap-1.5">
        {a.isHidden && <Pill>Oculta</Pill>}
        {!a.includeInNetWorth && <Pill>Fuera del balance global</Pill>}
        {a.isOverLimit && <Pill tone="neg">Sobre el límite</Pill>}
      </div>
      {credit && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
          <span className="text-mute">Límite</span><span className="num font-semibold text-right">{money(a.creditLimit ?? 0)}</span>
          <span className="text-mute">Disponible</span><span className={`num font-semibold text-right ${a.isOverLimit ? 'text-neg' : ''}`}>{money(a.availableCredit ?? 0)}</span>
          <span className="text-mute">Corte · Pago</span><span className="font-semibold text-right">{a.cutDay ? `Día ${a.cutDay}` : '—'} · {a.paymentDay ? `Día ${a.paymentDay}` : '—'}</span>
        </div>
      )}
      {credit && benefits.length > 0 && (
        <ul aria-label={`Beneficios de ${a.name}`} className="flex flex-col gap-1 text-[13px]">
          {benefits.map(b => <li key={b.id} className="flex justify-between gap-3"><span className="truncate">{b.name}</span><span className="num font-semibold text-pos">{rateLabel(b.benefitRate)}</span></li>)}
        </ul>
      )}
      <div className="flex gap-2">
        <Btn size="sm" onClick={onEdit}>Editar</Btn>
        <Btn size="sm" onClick={onAdjust}>Ajustar saldo</Btn>
      </div>
    </Card>
  )
}

export function Cuentas() {
  const query = useAccounts()
  const summary = useDashboardSummary()
  const benefits = useBenefits()
  const [sheet, setSheet] = useState<Sheet>(null)
  return (
    <div className="flex flex-col gap-6">
      <Card className="p-6 flex items-end justify-between gap-4 flex-wrap">
        <div><div className="text-mute font-semibold text-[14px]">Balance global</div><div className="num text-[34px] font-extrabold tracking-tight">{summary.data ? money(summary.data.netWorth) : '—'}</div></div>
        <Btn size="sm" v="primary" onClick={() => setSheet({ kind: 'form' })}><Plus size={15} />Cuenta</Btn>
      </Card>
      <Async query={query}>
        {all => {
          const g = groupAccounts([...all].sort((a, b) => a.name.localeCompare(b.name, 'es')))
          const groups = [['Tarjetas', g.cards], ['Cuentas', g.accounts], ['Ocultas', g.hidden]] as const
          if (!all.length) return <Card className="p-8 text-center text-mute">Aún no tienes cuentas. Crea la primera con el botón de arriba.</Card>
          return (
            <>
              {groups.filter(([, list]) => list.length).map(([title, list]) => (
                <section key={title} aria-label={title}>
                  <h2 className="text-[13px] font-bold text-mute mb-2 px-1">{title}</h2>
                  <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {list.map(a => <AccountCard key={a.id} a={a} benefits={(benefits.data ?? []).filter(b => b.accountId === a.id && b.isActive)} onEdit={() => setSheet({ kind: 'form', account: a })} onAdjust={() => setSheet({ kind: 'adjust', account: a })} />)}
                  </div>
                </section>
              ))}
            </>
          )
        }}
      </Async>
      {sheet?.kind === 'form' && <AccountFormSheet key={sheet.account?.id ?? 'new'} account={sheet.account} close={() => setSheet(null)} />}
      {sheet?.kind === 'adjust' && <AdjustBalanceSheet key={sheet.account.id} account={sheet.account} close={() => setSheet(null)} />}
    </div>
  )
}
