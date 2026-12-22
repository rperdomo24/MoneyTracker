'use client'
import Link from 'next/link'
import { Section } from '@/components/ui'
import { useAccounts } from '@/lib/api/queries'
import { CreditCardVisual } from '@/components/accounts/credit-card-visual'
import { Async } from '@/components/ui'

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
              {cards.map(c => <li key={c.id} className="snap-start shrink-0"><CreditCardVisual a={c} hide={hide} /></li>)}
            </ul>
          </Section>
        )
      }}
    </Async>
  )
}
