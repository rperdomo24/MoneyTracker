'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Btn, Card } from '@/components/ui'
import { useAccounts, useCategories, useTransactions } from '@/lib/api/queries'
import { filtersToParams, parseFilters, toApiFilter, type Filters } from '@/lib/filters'
import { money } from '@/lib/money'
import { kindOf } from '@/lib/transactions'
import { FiltersBar } from './filters-bar'
import { useTxForm } from './tx-form-context'
import { TxRows } from './tx-rows'

// accountId pins the list to one account (account page): the account filter is then hidden and kept out of the URL.
export function Movimientos({ accountId }: { accountId?: number } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const filters = useMemo(() => {
    const f = parseFilters(new URLSearchParams(params.toString()))
    return accountId ? { ...f, acc: [accountId] } : f
  }, [params, accountId])

  // The search box updates a local copy immediately; the URL (and the request) follow after a short pause.
  // shortcut: browser back/forward changes the results but not the box text; sync it if that bites.
  const [q, setQ] = useState(filters.q)
  const apply = (f: Filters) => {
    const qs = filtersToParams(accountId ? { ...f, acc: [] } : f).toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }
  useEffect(() => {
    if (q === filters.q) return
    const id = setTimeout(() => apply({ ...filters, q }), 350)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const { openEdit } = useTxForm()
  const accounts = useAccounts()
  const categories = useCategories()
  const txs = useTransactions(useMemo(() => toApiFilter(filters), [filters]))
  const s = txs.data

  return (
    <div>
      <FiltersBar value={{ ...filters, q }} onChange={f => (f.q !== q ? setQ(f.q) : apply(f))} accounts={accounts.data ?? []} hideAccount={!!accountId} categories={categories.data ?? []} />
      {s && (
        <div className="grid grid-cols-3 gap-2 mb-5">
          {([['Ingresos', s.totalIncome, 'text-pos'], ['Gastos', s.totalExpense, ''], ['Balance', s.balance, '']] as const).map(([label, v, cls]) => (
            <Card key={label} className="p-3 text-center">
              <div className="text-[12px] font-semibold text-mute">{label}</div>
              <div className={`num font-bold text-[15px] ${cls}`}>{money(label === 'Gastos' ? -Math.abs(v ?? 0) : (v ?? 0))}</div>
            </Card>
          ))}
        </div>
      )}
      {txs.isError ? (
        <Card className="p-6 text-center">
          <p role="alert" className="text-neg font-semibold mb-3">{txs.error.message}</p>
          <Btn onClick={() => void txs.refetch()}>Reintentar</Btn>
        </Card>
      ) : txs.isPending ? (
        <p className="text-mute text-center py-12" role="status">Cargando…</p>
      ) : s?.transactions?.length ? (
        <div className={txs.isPlaceholderData ? 'opacity-60 transition' : 'transition'}>
          <TxRows txs={s.transactions} onOpen={t => kindOf(t) !== 'adjustment' && openEdit(t)} />
        </div>
      ) : (
        <Card className="p-8 text-center text-mute">No hay movimientos con estos filtros.</Card>
      )}
    </div>
  )
}
