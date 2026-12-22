'use client'
import { ChevronRight, Pencil, Plus, Scale } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { useTxForm } from '@/components/tx/tx-form-context'
import { Async, Avatar, Btn, Card, IconBtn, Pill, Section } from '@/components/ui'
import { creditUse, defaultColor, nextPayment, typeName } from '@/lib/accounts'
import { useBenefits, type Benefit } from '@/lib/api/benefits'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { useAccounts } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { rateLabel } from '@/lib/benefits'
import { cardCycle, fdate } from '@/lib/dates'
import { cx } from '@/lib/cx'
import { money } from '@/lib/money'
import { AccountFormSheet } from './account-form'
import { AdjustBalanceSheet } from './adjust-balance'
import { CreditCardVisual } from './credit-card-visual'

type Sheet = { kind: 'form'; account?: Account } | { kind: 'adjust'; account: Account } | null

function CardBlock({ a, benefits, onEdit, onAdjust }: { a: Account; benefits: Benefit[]; onEdit: () => void; onAdjust: () => void }) {
  const { openNew } = useTxForm()
  const debt = Math.max(0, -(a.currentBalance ?? 0))
  const cut = a.cutDay && a.paymentDay ? cardCycle(a.cutDay, a.paymentDay).cut : null
  const pay = nextPayment(a)
  return (
    <div className="flex flex-col gap-3">
      <CreditCardVisual a={a} big />
      <Card className="p-4 grid grid-cols-3 text-center divide-x divide-line">
        <div><div className="text-mute text-[12px]">Corte</div><div className="font-bold">{cut ? fdate(cut) : '—'}</div></div>
        <div><div className="text-mute text-[12px]">Pago</div><div className="font-bold">{pay ? fdate(pay) : '—'}</div></div>
        <div><div className="text-mute text-[12px]">Uso</div><div className="font-bold">{a.creditLimit ? `${Math.round(creditUse(a) * 100)} %` : '—'}</div></div>
      </Card>
      {benefits.length > 0 && (
        <ul aria-label={`Beneficios de ${a.name}`} className="flex flex-col gap-1 text-[13px] px-1">
          {benefits.map(b => <li key={b.id} className="flex justify-between gap-3"><span className="truncate">{b.name}</span><span className="num font-semibold text-pos">{rateLabel(b.benefitRate)}</span></li>)}
        </ul>
      )}
      <Btn v="primary" disabled={!debt} onClick={() => openNew('transfer', undefined, { toAccountId: a.id, amount: debt.toFixed(2) })}>Pagar {money(debt)}</Btn>
      <div className="flex gap-2"><Btn size="sm" onClick={onEdit}>Editar</Btn><Btn size="sm" onClick={onAdjust}>Ajustar saldo</Btn></div>
    </div>
  )
}

function AccountRow({ a, onEdit, onAdjust }: { a: Account; onEdit: () => void; onAdjust: () => void }) {
  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const balance = a.currentBalance ?? 0
  const sub = [a.bankName || typeName(a.type), !a.includeInNetWorth && 'fuera del balance', a.isHidden && 'oculta'].filter(Boolean).join(' · ')
  return (
    <div className={cx('flex items-center rounded-2xl hover:bg-soft/60', a.isHidden && 'opacity-70')}>
      <Link href={`/cuentas/${a.id}`} aria-label={`Ver ${a.name}`} className="flex items-center gap-3 p-3 flex-1 min-w-0">
        <Avatar size={44} color={a.color || defaultColor(a.type)} icon={<Icon size={20} />} />
        <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{a.name}</span><span className="block text-mute text-[13px] truncate">{sub}</span></span>
        <span className="text-right"><span className={cx('num font-bold block', balance < 0 && 'text-neg')}>{money(balance)}</span>{a.isOverLimit && <Pill tone="neg">Sobre el límite</Pill>}</span>
        <ChevronRight size={18} className="text-mute shrink-0" aria-hidden="true" />
      </Link>
      <IconBtn label={`Editar ${a.name}`} onClick={onEdit}><Pencil size={16} /></IconBtn>
      <IconBtn label={`Ajustar saldo de ${a.name}`} onClick={onAdjust}><Scale size={16} /></IconBtn>
    </div>
  )
}

export function Cuentas() {
  const query = useAccounts()
  const benefits = useBenefits()
  const [sheet, setSheet] = useState<Sheet>(null)
  return (
    <div className="flex flex-col gap-8">
      <div className="flex justify-end -mb-4"><Btn size="sm" v="primary" onClick={() => setSheet({ kind: 'form' })}><Plus size={15} />Cuenta</Btn></div>
      <Async query={query}>
        {all => {
          if (!all.length) return <Card className="p-8 text-center text-mute">Aún no tienes cuentas. Crea la primera con el botón de arriba.</Card>
          const byName = [...all].sort((a, b) => a.name.localeCompare(b.name, 'es'))
          const cards = byName.filter(a => a.type === 'Credit' && !a.isHidden)
          const others = byName.filter(a => !cards.includes(a))
          const edit = (a: Account) => () => setSheet({ kind: 'form', account: a })
          const adjust = (a: Account) => () => setSheet({ kind: 'adjust', account: a })
          return (
            <>
              {cards.length > 0 && (
                <section aria-label="Tarjetas" className="grid sm:grid-cols-2 gap-5">
                  {cards.map(a => <CardBlock key={a.id} a={a} benefits={(benefits.data ?? []).filter(b => b.accountId === a.id && b.isActive)} onEdit={edit(a)} onAdjust={adjust(a)} />)}
                </section>
              )}
              {others.length > 0 && (
                <Section title="Cuentas"><Card className="p-1.5">{others.map(a => <AccountRow key={a.id} a={a} onEdit={edit(a)} onAdjust={adjust(a)} />)}</Card></Section>
              )}
            </>
          )
        }}
      </Async>
      {sheet?.kind === 'form' && <AccountFormSheet key={sheet.account?.id ?? 'new'} account={sheet.account} close={() => setSheet(null)} />}
      {sheet?.kind === 'adjust' && <AdjustBalanceSheet key={sheet.account.id} account={sheet.account} close={() => setSheet(null)} />}
    </div>
  )
}
