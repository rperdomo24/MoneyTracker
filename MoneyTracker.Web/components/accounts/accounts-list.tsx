'use client'
import Link from 'next/link'
import { Btn } from '@/components/ui'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { useAccounts } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { money } from '@/lib/money'

function Row({ a, onNavigate }: { a: Account; onNavigate?: () => void }) {
  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const credit = a.type === 'Credit'
  return (
    <Link href={`/cuentas/${a.id}`} onClick={onNavigate} className="flex items-center gap-3 p-3 pl-4 rounded-2xl hover:bg-soft transition">
      <span className="grid place-items-center w-11 h-11 rounded-2xl shrink-0 text-white bg-brand2" style={{ background: a.color || undefined }} aria-hidden="true"><Icon size={20} /></span>
      <span className="flex-1 min-w-0">
        <span className="block font-semibold text-[15px] truncate">{a.name}</span>
        <span className="block text-mute text-[13px] truncate">{credit ? `Disponible ${money(a.availableCredit ?? 0)}` : a.bankName || ' '}</span>
      </span>
      <span className="num font-bold text-[15px]">{money(a.currentBalance ?? 0)}</span>
    </Link>
  )
}

// Grouped like the demo: cards first, then everything else. Balances are the API's per-account values.
export function AccountsList({ onNavigate }: { onNavigate?: () => void }) {
  const { data, isPending, isError, error, refetch } = useAccounts()
  if (isPending) return <p className="text-mute text-center py-12" role="status">Cargando…</p>
  if (isError) return <div className="text-center py-8"><p role="alert" className="text-neg font-semibold mb-3">{error.message}</p><Btn onClick={() => void refetch()}>Reintentar</Btn></div>
  const visible = data.filter(a => !a.isHidden).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  if (!visible.length) return <p className="text-mute text-center py-12">Aún no tienes cuentas.</p>
  const groups = [['Tarjetas', visible.filter(a => a.type === 'Credit')], ['Cuentas', visible.filter(a => a.type !== 'Credit')]] as const
  return (
    <div className="space-y-5">
      {groups.filter(([, list]) => list.length).map(([title, list]) => (
        <section key={title}>
          <h3 className="text-[13px] font-bold text-mute mb-1 px-1">{title}</h3>
          <div>{list.map(a => <Row key={a.id} a={a} onNavigate={onNavigate} />)}</div>
        </section>
      ))}
    </div>
  )
}
