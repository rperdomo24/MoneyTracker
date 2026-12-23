'use client'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useTxForm } from '@/components/tx/tx-form-context'
import { Btn, Card } from '@/components/ui'
import { cardSkin, creditUse, nextPayment } from '@/lib/accounts'
import type { Benefit } from '@/lib/api/benefits'
import type { Account } from '@/lib/api/types'
import { rateLabel } from '@/lib/benefits'
import { cardCycle, fdate } from '@/lib/dates'
import { money } from '@/lib/money'

// Stacked: each card shows only its top strip. Open: the chosen card is whole and the rest peek out below as thin edges.
const STRIP = 64, CARD_H = 196, PEEK = 12, GAP = 16
const debtOf = (a: Account) => Math.max(0, -(a.currentBalance ?? 0))
const pct = (n: number) => `${Math.round(n * 100)} %`

function WalletCard({ a, selected, onClick, style }: { a: Account; selected: boolean; onClick: () => void; style: React.CSSProperties }) {
  const debt = debtOf(a)
  const use = creditUse(a)
  const pay = nextPayment(a)
  return (
    <button type="button" onClick={onClick} style={{ ...style, background: cardSkin(a.color) }} aria-expanded={selected} aria-label={`${a.cardDisplayName || a.name}, deuda ${money(debt)}`}
      className="absolute inset-x-0 top-0 text-left rounded-3xl p-5 text-white shadow-[0_-6px_20px_-8px_rgb(0_0_0/.35)] overflow-hidden flex flex-col">
      <span className="absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/[.07]" aria-hidden="true" />
      <span className="absolute right-10 top-20 w-28 h-28 rounded-full bg-white/[.05]" aria-hidden="true" />
      <span className="relative flex items-start justify-between gap-3" style={{ minHeight: STRIP - 28 }}>
        <span className="min-w-0"><span className="block text-[11px] text-white/65 font-semibold truncate">{a.bankName || ' '}</span><span className="block font-bold truncate">{a.cardDisplayName || a.name}</span></span>
        <span className="text-right shrink-0"><span className="block text-[11px] text-white/65">Deuda</span><span className="block num font-extrabold">{money(debt)}</span></span>
      </span>
      <span className="relative mt-auto block">
        <span className="block w-10 h-7 rounded-md bg-gradient-to-br from-[#e9d48a] to-[#b8953e] opacity-90 mb-4" aria-hidden="true" />
        <span className="flex items-center justify-between text-[12px] text-white/80"><span className="num">Disponible {money(a.availableCredit ?? 0)}</span>{pay ? <span>Pago {fdate(pay)}</span> : null}</span>
        <span className="block h-1 rounded-full bg-white/15 mt-2" role="img" aria-label={`Uso del crédito ${Math.round(use * 100)}%`}><span className={`block h-full rounded-full ${use >= 0.8 ? 'bg-[#ff8f80]' : use >= 0.5 ? 'bg-[#f2b45a]' : 'bg-lime'}`} style={{ width: `${Math.min(100, use * 100)}%` }} /></span>
      </span>
    </button>
  )
}

function Detail({ a, benefits, onEdit, onAdjust }: { a: Account; benefits: Benefit[]; onEdit: () => void; onAdjust: () => void }) {
  const { openNew } = useTxForm()
  const debt = debtOf(a)
  const cut = a.cutDay && a.paymentDay ? cardCycle(a.cutDay, a.paymentDay).cut : null
  const pay = nextPayment(a)
  return (
    <div className="mt-4 flex flex-col gap-3">
      <Card className="p-4 grid grid-cols-4 text-center divide-x divide-line">
        <div><div className="text-mute text-[11px]">Corte</div><div className="font-bold text-[14px]">{cut ? fdate(cut) : '—'}</div></div>
        <div><div className="text-mute text-[11px]">Pago</div><div className="font-bold text-[14px]">{pay ? fdate(pay) : '—'}</div></div>
        <div><div className="text-mute text-[11px]">Disponible</div><div className="font-bold text-[14px] num">{money(a.availableCredit ?? 0)}</div></div>
        <div><div className="text-mute text-[11px]">Uso</div><div className="font-bold text-[14px]">{a.creditLimit ? pct(creditUse(a)) : '—'}</div></div>
      </Card>
      {benefits.length > 0 && (
        <ul aria-label={`Beneficios de ${a.name}`} className="flex flex-col gap-1 text-[13px] px-1">
          {benefits.map(b => <li key={b.id} className="flex justify-between gap-3"><span className="truncate">{b.name}</span><span className="num font-semibold text-pos">{rateLabel(b.benefitRate)}</span></li>)}
        </ul>
      )}
      <div className="flex gap-2">
        <Btn v="primary" className="flex-1 num" disabled={!debt} onClick={() => openNew('transfer', undefined, { toAccountId: a.id, amount: debt.toFixed(2) })}>Pagar {money(debt)}</Btn>
        <Link href={`/cuentas/${a.id}`} className="inline-flex items-center gap-1 h-11 px-4 rounded-2xl bg-card shadow-card font-semibold text-[14px]">Movimientos<ChevronRight size={16} aria-hidden="true" /></Link>
      </div>
      <div className="flex gap-2"><Btn size="sm" onClick={onEdit}>Editar</Btn><Btn size="sm" onClick={onAdjust}>Ajustar saldo</Btn></div>
    </div>
  )
}

export function CardWallet({ cards, benefits, onEdit, onAdjust }: { cards: Account[]; benefits: Benefit[]; onEdit: (a: Account) => void; onAdjust: (a: Account) => void }) {
  const router = useRouter()
  const [sel, setSel] = useState<number | null>(null)
  const s = cards.find(c => c.id === sel) // a card that went away simply leaves the stack closed
  const others = cards.filter(c => c !== s)
  const rank = (c: Account) => Math.min(others.indexOf(c), 4)
  const height = s ? CARD_H + GAP + Math.min(others.length, 5) * PEEK : (cards.length - 1) * STRIP + CARD_H
  const y = (c: Account, i: number) => (!s ? i * STRIP : c === s ? 0 : CARD_H + GAP + rank(c) * PEEK)
  const totalDebt = cards.reduce((t, c) => t + debtOf(c), 0)
  const totalLimit = cards.reduce((t, c) => t + (c.creditLimit ?? 0), 0)
  return (
    <section aria-label="Tarjetas">
      <div className="flex items-end justify-between mb-3">
        <div><h2 className="text-[17px] font-bold tracking-tight">Tarjetas</h2><div className="text-mute text-[13px] num">Debes {money(totalDebt)} · uso {pct(totalLimit ? totalDebt / totalLimit : 0)}</div></div>
        {s && <button type="button" onClick={() => setSel(null)} className="text-[13px] font-semibold text-brand2 dark:text-lime">Ver todas</button>}
      </div>
      <div className="relative" style={{ height, transition: 'height .3s cubic-bezier(.2,.8,.2,1)', clipPath: 'inset(-24px -24px 0 -24px)' }}>
        {cards.map((c, i) => (
          <WalletCard key={c.id} a={c} selected={c === s} onClick={() => (c === s ? router.push(`/cuentas/${c.id}`) : setSel(c.id!))}
            style={{
              height: CARD_H, zIndex: s ? (c === s ? 50 : 10 + rank(c)) : i + 1, transformOrigin: 'top center', transition: 'transform .35s cubic-bezier(.2,.8,.2,1)',
              transform: `translateY(${y(c, i)}px) scale(${s && c !== s ? 0.94 + Math.min(rank(c), 3) * 0.02 : 1})`,
            }} />
        ))}
      </div>
      {s ? <Detail a={s} benefits={benefits.filter(b => b.accountId === s.id && b.isActive)} onEdit={() => onEdit(s)} onAdjust={() => onAdjust(s)} />
        : <p className="text-[12px] text-mute mt-2 text-center">Toca una tarjeta para ver su detalle</p>}
    </section>
  )
}
