'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeftRight, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Btn, Card, Switch } from '@/components/ui'
import { nextPayment, typeName } from '@/lib/accounts'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { useAccounts } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { cardCycle, fdate, rel, today } from '@/lib/dates'
import { money } from '@/lib/money'
import { Movimientos } from '@/components/tx/movimientos'
import { useTxForm } from '@/components/tx/tx-form-context'
import { AccountFormSheet } from './account-form'
import { AdjustBalanceSheet } from './adjust-balance'
import { BalanceHistory, useAccountHistory } from './balance-history'
import { DeleteAccountSheet } from './delete-account'
import { CreditCardVisual } from './credit-card-visual'
import { useNetWorthToggle } from './use-net-worth'

type Kpi = readonly [label: string, value: string, cls?: string, hint?: string]
const TRANSFERS = 'Incluye transferencias'

// The month's numbers: they do not follow the chart's range.
function Kpis({ a }: { a: Account }) {
  const month = useAccountHistory(a.id!, Number(today().slice(8, 10))).data
  const show = (n: number | undefined, sign = '') => (n === undefined ? '—' : `${n ? sign : ''}${money(n)}`)
  let items: Kpi[]
  if (a.type === 'Credit') {
    const pay = nextPayment(a)
    items = [
      ['Deuda actual', money(Math.max(0, -(a.currentBalance ?? 0))), 'text-neg'],
      ['Disponible', money(a.availableCredit ?? 0), a.isOverLimit ? 'text-neg' : ''],
      ['Próximo corte', a.cutDay && a.paymentDay ? fdate(cardCycle(a.cutDay, a.paymentDay).cut) : '—'],
      ['Pagar antes de', pay ? `${fdate(pay)} · ${rel(pay.slice(0, 10)).toLowerCase()}` : '—'],
    ]
  } else {
    items = [
      ['Entró este mes', show(month?.in, '+'), 'text-pos', TRANSFERS],
      ['Salió este mes', show(month?.out, '−'), '', TRANSFERS],
      ['Movimientos', month?.count === undefined ? '—' : String(month.count)],
      ['En el balance', a.includeInNetWorth ? 'Sí' : 'No'],
    ]
  }
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map(([label, value, cls = '', hint]) => (
        <Card key={label} className="p-4">
          <dt className="text-mute text-[12px] font-semibold" title={hint}>{label}{hint && <span className="sr-only"> ({hint.toLowerCase()})</span>}</dt>
          <dd className={`num text-[18px] font-extrabold ${cls}`}>{value}</dd>
        </Card>
      ))}
    </dl>
  )
}

export function AccountPage({ id }: { id: number }) {
  const { data, isPending, isError, error, refetch } = useAccounts()
  const { openNew } = useTxForm()
  const netWorth = useNetWorthToggle()
  const [sheet, setSheet] = useState<'edit' | 'adjust' | 'delete' | null>(null)
  const router = useRouter()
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
      <div className="grid md:grid-cols-[minmax(0,320px)_1fr] gap-5 items-stretch">
        {credit ? <CreditCardVisual a={a} big /> : (
          <div className="rounded-3xl p-6 flex flex-col justify-between bg-brand text-white shadow-card min-h-[180px]">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-white/15 grid place-items-center shrink-0" aria-hidden="true"><Icon size={20} /></span>
              <div className="min-w-0">
                <div className="font-bold truncate">{a.name}</div>
                <div className="text-white/70 text-[13px] truncate">{a.bankName || typeName(a.type)}</div>
              </div>
            </div>
            <div className="mt-6">
              <div className="text-white/70 text-[13px]">Saldo</div>
              <div className="num text-[36px] font-extrabold tracking-tight">{money(balance)}</div>
            </div>
          </div>
        )}
        <BalanceHistory id={id} credit={credit} />
      </div>

      <Kpis a={a} />

      <div className="flex flex-wrap items-center gap-2">
        {credit && <Btn v="primary" className="num" disabled={!debt} onClick={() => openNew('transfer', undefined, { toAccountId: id, amount: debt.toFixed(2) })}>Pagar {money(debt)}</Btn>}
        <Btn onClick={() => openNew('expense', id)}><Plus size={17} />Movimiento</Btn>
        <Btn onClick={() => openNew('transfer', id)}><ArrowLeftRight size={17} />Transferir</Btn>
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-[14px] font-semibold">Contar en el balance</span>
          <Switch checked={!!a.includeInNetWorth} disabled={netWorth.busy} onChange={() => void netWorth.toggle(a)} label="Contar en el balance global" />
        </div>
      </div>

      <section aria-label="Movimientos de la cuenta">
        <h2 className="font-bold text-[17px] mb-3">Movimientos de la cuenta</h2>
        <Movimientos accountId={id} />
      </section>

      <details className="group">
        <summary className="cursor-pointer list-none flex items-center gap-2 font-bold text-[17px]"><ChevronRight size={18} className="transition group-open:rotate-90" aria-hidden="true" />Ajustes de la cuenta</summary>
        <Card className="p-4 mt-4 max-w-xl flex flex-col gap-3">
          <p className="font-semibold text-[14px]">¿No cuadra con el banco?</p>
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" onClick={() => setSheet('adjust')}>Ajustar saldo</Btn>
            <Btn size="sm" onClick={() => setSheet('edit')}>Configurar cuenta</Btn>
          </div>
          <div className="pt-3 border-t border-line"><Btn size="sm" v="danger" onClick={() => setSheet('delete')}>Eliminar cuenta</Btn></div>
        </Card>
      </details>
      {sheet === 'adjust' && <AdjustBalanceSheet account={a} close={() => setSheet(null)} />}
      {sheet === 'delete' && <DeleteAccountSheet account={a} close={() => setSheet(null)} onDeleted={() => router.replace('/cuentas')} />}
      {sheet === 'edit' && <AccountFormSheet account={a} close={() => setSheet(null)} />}
    </div>
  )
}
