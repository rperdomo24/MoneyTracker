import Link from 'next/link'
import { cardSkin, creditUse, nextPayment } from '@/lib/accounts'
import type { Account } from '@/lib/api/types'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'

const mask = (hide: boolean, v: string) => (hide ? '••••' : v)

// The card as drawn in the design: gradient from the account color, soft circles, chip, debt and the next payment day.
export function CreditCardVisual({ a, hide = false, big = false }: { a: Account; hide?: boolean; big?: boolean }) {
  const debt = Math.max(0, -(a.currentBalance ?? 0))
  const use = creditUse(a)
  const pay = nextPayment(a)
  return (
    <Link href={`/cuentas/${a.id}`} className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-card flex flex-col ${big ? 'w-full aspect-[1.6]' : 'w-[300px] h-[180px]'}`} style={{ background: cardSkin(a.color) }}>
      <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/[.06]" aria-hidden="true" />
      <div className="absolute -right-4 top-16 w-28 h-28 rounded-full bg-white/[.05]" aria-hidden="true" />
      <div className="relative flex justify-between items-start gap-3">
        <div className="min-w-0"><div className="text-[12px] text-white/60 font-semibold truncate">{a.bankName || ' '}</div><div className="font-bold truncate">{a.cardDisplayName || a.name}</div></div>
        <div className="w-9 h-7 rounded-md bg-gradient-to-br from-[#e9d48a] to-[#b8953e] opacity-90 shrink-0" aria-hidden="true" />
      </div>
      <div className="relative mt-auto">
        <div className="text-[12px] text-white/60">Deuda actual</div>
        <div className="num text-[26px] font-extrabold leading-tight">{mask(hide, money(debt))}</div>
        <div className="flex justify-between mt-2 text-[12px] text-white/75"><span>Disponible {mask(hide, money(a.availableCredit ?? 0))}</span>{pay ? <span>Pago {fdate(pay)}</span> : null}</div>
        <div className="h-1 rounded-full bg-white/15 mt-2" role="img" aria-label={`Uso del crédito ${Math.round(use * 100)}%`}><div className={`h-full rounded-full ${use >= 0.8 ? 'bg-[#ff8f80]' : use >= 0.5 ? 'bg-[#f2b45a]' : 'bg-lime'}`} style={{ width: `${Math.min(100, use * 100)}%` }} /></div>
      </div>
    </Link>
  )
}
