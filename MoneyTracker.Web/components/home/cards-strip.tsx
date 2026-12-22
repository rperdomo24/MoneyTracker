'use client'
import Link from 'next/link'
import { Section } from '@/components/ui'
import { useAccounts } from '@/lib/api/queries'
import { money } from '@/lib/money'
import { Async } from '@/components/ui'

const mask = (hide: boolean, v: string) => (hide ? '••••' : v)

export function CardsStrip({ hide }: { hide: boolean }) {
  const accounts = useAccounts()
  return (
    <Async query={accounts}>
      {list => {
        const cards = list.filter(a => a.type === 'Credit' && !a.isHidden).sort((a, b) => a.name.localeCompare(b.name, 'es'))
        if (!cards.length) return null
        return (
          <Section title="Mis tarjetas" action={<Link href="/cuentas" className="text-[14px] font-semibold text-brand2 dark:text-lime">Ver todo</Link>}>
            <ul className="flex gap-4 overflow-x-auto no-sb snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
              {cards.map(c => {
                const debt = Math.max(0, -(c.currentBalance ?? 0))
                const use = c.creditLimit ? debt / c.creditLimit : 0
                return (
                  <li key={c.id} className="snap-start shrink-0">
                    <Link href={`/cuentas/${c.id}`} className="block w-[300px] h-[180px] rounded-3xl p-5 text-white bg-brand shadow-card flex flex-col" style={{ background: c.color || undefined }}>
                      <div className="text-[12px] text-white/60 font-semibold truncate">{c.bankName || ' '}</div>
                      <div className="font-bold truncate">{c.cardDisplayName || c.name}</div>
                      <div className="mt-auto">
                        <div className="text-[12px] text-white/60">Deuda actual</div>
                        <div className="num text-[26px] font-extrabold leading-tight">{mask(hide, money(debt))}</div>
                        <div className="flex justify-between mt-2 text-[12px] text-white/75"><span>Disponible {mask(hide, money(c.availableCredit ?? 0))}</span>{c.paymentDay ? <span>Pago día {c.paymentDay}</span> : null}</div>
                        <div className="h-1 rounded-full bg-white/15 mt-2" role="img" aria-label={`Uso del crédito ${Math.round(use * 100)}%`}><div className={`h-full rounded-full ${use >= 0.8 ? 'bg-[#ff8f80]' : use >= 0.5 ? 'bg-[#f2b45a]' : 'bg-lime'}`} style={{ width: `${Math.min(100, use * 100)}%` }} /></div>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Section>
        )
      }}
    </Async>
  )
}
