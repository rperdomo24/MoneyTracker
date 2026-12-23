'use client'
import Link from 'next/link'
import { ArrowLeftRight, Plus } from 'lucide-react'
import { Btn, Card } from '@/components/ui'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { useAccounts } from '@/lib/api/queries'
import { money } from '@/lib/money'
import { Movimientos } from '@/components/tx/movimientos'
import { useTxForm } from '@/components/tx/tx-form-context'
import { BalanceHistory } from './balance-history'

const Stat = ({ label, value, cls = '' }: { label: string; value: string; cls?: string }) => (
  <Card className="p-4">
    <div className="text-mute text-[12px] font-semibold">{label}</div>
    <div className={`num text-[18px] font-extrabold ${cls}`}>{value}</div>
  </Card>
)
const day = (n?: number | null) => (n ? `Día ${n}` : '—')

export function AccountPage({ id }: { id: number }) {
  const { data, isPending, isError, error, refetch } = useAccounts()
  const { openNew } = useTxForm()
  if (isPending) return <p className="text-mute text-center py-12" role="status">Cargando…</p>
  if (isError) return <Card className="p-6 text-center"><p role="alert" className="text-neg font-semibold mb-3">{error.message}</p><Btn onClick={() => void refetch()}>Reintentar</Btn></Card>
  const a = data.find(x => x.id === id)
  if (!a) return <Card className="p-10 text-center">Cuenta no encontrada. <Link href="/cuentas" className="text-brand2 font-semibold">Ver cuentas</Link></Card>

  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const credit = a.type === 'Credit'
  const balance = a.currentBalance ?? 0
  const debt = Math.max(0, -balance)
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-3xl p-6 bg-brand text-white shadow-card" style={{ background: a.color || undefined }}>
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-white/15 grid place-items-center" aria-hidden="true"><Icon size={20} /></span>
          <div className="min-w-0">
            <h1 className="font-bold truncate">{a.name}</h1>
            <div className="text-white/70 text-[13px] truncate">{a.bankName || (credit ? 'Tarjeta de crédito' : ' ')}</div>
          </div>
        </div>
        <div className="mt-6 text-white/70 text-[13px]">{credit ? 'Deuda actual' : 'Saldo'}</div>
        <div className="num text-[36px] font-extrabold tracking-tight">{money(credit ? debt : balance)}</div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {credit ? (
          <>
            <Stat label="Disponible" value={money(a.availableCredit ?? 0)} cls={a.isOverLimit ? 'text-neg' : ''} />
            <Stat label="Límite" value={money(a.creditLimit ?? 0)} />
            <Stat label="Día de corte" value={day(a.cutDay)} />
            <Stat label="Día de pago" value={day(a.paymentDay)} />
          </>
        ) : (
          <Stat label="En el balance" value={a.includeInNetWorth ? 'Sí' : 'No'} />
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => openNew('expense', id)}><Plus size={17} />Movimiento</Btn>
        <Btn onClick={() => openNew('transfer', id)}><ArrowLeftRight size={17} />Transferir</Btn>
      </div>

      <BalanceHistory id={id} credit={credit} />

      <section aria-label="Movimientos de la cuenta">
        <h2 className="font-bold text-[17px] mb-3">Movimientos de la cuenta</h2>
        <Movimientos accountId={id} />
      </section>
    </div>
  )
}
