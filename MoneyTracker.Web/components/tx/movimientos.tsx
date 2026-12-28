'use client'
import { Search } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Btn, Card, usePdfExport } from '@/components/ui'
import { exportTransactionsPdf } from '@/lib/api/pdf'
import type { Transaction } from '@/lib/api/types'
import { useAccounts, useCategories, useTransactions } from '@/lib/api/queries'
import { countByAccount, countByCategory } from '@/lib/combo'
import { filtersToParams, parseFilters, toApiFilter, type Filters } from '@/lib/filters'
import { money } from '@/lib/money'
import { AccAction, CatAction } from './combo-filters'
import { ImportTray } from './import-tray'
import { FiltersBar } from './filters-bar'
import { useTxForm } from './tx-form-context'
import { useTxActions } from './use-tx-actions'
import { TxRows } from './tx-rows'
import { SelectionTotals } from './selection-totals'

const PAGE = 50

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

  const { openDetail } = useTxForm()
  const { deleteTxs, duplicateTx, retarget } = useTxActions()
  // null = normal list; a map (possibly empty) = "select several" mode. Keeps the rows so a filter change cannot lose them.
  const [picked, setPicked] = useState<Map<number, Transaction> | null>(null)
  const [busy, setBusy] = useState(false)
  const toggle = (t: Transaction) => setPicked(m => { const n = new Map(m); if (n.has(t.id!)) n.delete(t.id!); else n.set(t.id!, t); return n })
  async function run(action: (list: Transaction[]) => Promise<boolean>) {
    setBusy(true)
    const done = await action([...(picked?.values() ?? [])])
    setBusy(false)
    if (done) setPicked(null)
  }
  const defaults = parseFilters(new URLSearchParams())
  const filtered = !!(q || filters.kind || filters.cat.length || (!accountId && filters.acc.length) || filters.period !== defaults.period)
  const clear = () => { setQ(''); apply({ ...defaults, acc: accountId ? [accountId] : [] }) }
  const accounts = useAccounts()
  const pdf = usePdfExport()
  const accountName = accountId ? accounts.data?.find(a => a.id === accountId)?.name : undefined
  const title = accountName ? `Movimientos · ${accountName}` : undefined
  const categories = useCategories()
  const txs = useTransactions(useMemo(() => toApiFilter(filters), [filters]))
  const s = txs.data
  // How many rows are painted; a different filter starts again from the first page.
  const listKey = JSON.stringify(toApiFilter(filters))
  const [page, setPage] = useState({ key: listKey, n: PAGE })
  const limit = page.key === listKey ? page.n : PAGE
  // Each filter's counts follow the *other* filters: ask the same list with that one cleared (same key as above when it is already empty).
  const catList = useTransactions(useMemo(() => toApiFilter({ ...filters, cat: [] }), [filters]))
  const accList = useTransactions(useMemo(() => toApiFilter({ ...filters, acc: [] }), [filters]))
  const catCounts = useMemo(() => countByCategory(catList.data?.transactions ?? [], categories.data ?? []), [catList.data, categories.data])
  const accCounts = useMemo(() => countByAccount(accList.data?.transactions ?? []), [accList.data])

  return (
    <div>
      {pdf.preview}
      {!accountId && <div className="mb-5"><ImportTray invite /></div>}
      <FiltersBar value={{ ...filters, q }} onChange={f => (f.q !== q ? setQ(f.q) : apply(f))} accounts={accounts.data ?? []} hideAccount={!!accountId} onClear={filtered ? clear : undefined} categories={categories.data ?? []} catCounts={catCounts} accCounts={accCounts} />
      {/* While selecting, the totals of the selection take their place, inside the bar that stays on screen. */}
      {s && !(picked && s.transactions?.length) && (
        <div className="grid grid-cols-3 gap-3 mb-5">
          {([['Gastos', -Math.abs(s.totalExpense ?? 0), ''], ['Ingresos', s.totalIncome ?? 0, 'text-pos'], ['Neto', s.balance ?? 0, (s.balance ?? 0) < 0 ? 'text-neg' : '']] as const).map(([label, v, cls]) => (
            <Card key={label} className="p-4">
              <div className="text-[13px] font-semibold text-mute">{label}</div>
              <div className={`num text-[18px] sm:text-[22px] font-extrabold ${cls}`}>{money(v, { sign: label !== 'Gastos' })}</div>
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
          {picked ? (
            <Card className="sticky top-2 z-10 mb-4 p-2 pl-4 flex flex-wrap items-center gap-2">
              <SelectionTotals items={[...picked.values()]} />
              <span className="flex-1 font-semibold text-[14px]" role="status">{picked.size === 1 ? '1 seleccionado' : `${picked.size} seleccionados`}</span>
              <CatAction categories={categories.data ?? []} disabled={busy || !picked.size} onPick={id => { const category = categories.data?.find(c => c.id === id); if (category) void run(l => retarget(l, { category })) }} />
              <AccAction accounts={accounts.data ?? []} disabled={busy || !picked.size} onPick={id => void run(l => retarget(l, { accountId: id }))} />
              <Btn size="sm" disabled={busy || picked.size !== 1} onClick={() => void run(l => duplicateTx(l[0]!))}>Duplicar</Btn>
              <Btn size="sm" disabled={busy || pdf.busy || !picked.size} onClick={() => void pdf.run(() => exportTransactionsPdf({ ids: [...picked.keys()] }))}>{pdf.busy ? 'Generando…' : 'PDF'}</Btn>
              <Btn size="sm" v="danger" disabled={busy || !picked.size} onClick={() => void run(deleteTxs)}>Eliminar</Btn>
              <Btn size="sm" v="ghost" disabled={busy} onClick={() => setPicked(null)}>Cancelar</Btn>
            </Card>
          ) : (
            <div className="flex justify-end gap-1 mb-2">
              <Btn size="sm" v="ghost" disabled={pdf.busy} onClick={() => void pdf.run(() => exportTransactionsPdf({ title, filter: toApiFilter(filters) }))}>{pdf.busy ? 'Generando…' : 'Exportar PDF'}</Btn>
              <Btn size="sm" v="ghost" onClick={() => setPicked(new Map())}>Seleccionar</Btn>
            </div>
          )}
          <TxRows txs={s.transactions} limit={limit} onMore={() => setPage({ key: listKey, n: limit + PAGE })} onOpen={openDetail} selection={picked ? { ids: new Set(picked.keys()), toggle } : undefined} />
        </div>
      ) : (
        <Card className="p-10 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-soft grid place-items-center mb-3"><Search className="text-mute" aria-hidden="true" /></div>
          <div className="font-bold text-[17px]">Sin resultados</div>
          <p className="text-mute mt-1">No hay movimientos con estos filtros.</p>
          {filtered && <Btn className="mt-4" onClick={clear}>Limpiar filtros</Btn>}
        </Card>
      )}
    </div>
  )
}
