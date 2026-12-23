'use client'
import * as D from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useGoals } from '@/lib/api/goals'
import { useLoans } from '@/lib/api/loans'
import { useAccounts, useCategories, useTransactions } from '@/lib/api/queries'
import { useRecurring } from '@/lib/api/recurring'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'
import { NAV } from '@/lib/nav'
import { systemName } from '@/lib/system-names'
import { txDay, txTitle } from '@/lib/transactions'
import { useQuickActions, type QuickAction } from './quick-actions'

const GROUP = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-mute'

type ItemProps = { value: string; onSelect: () => void; children: ReactNode }

export function CommandMenu({ open, onOpenChange, go, run: runAction }: { open: boolean; onOpenChange: (o: boolean) => void; go: (href: string) => void; run: (a: QuickAction) => void }) {
  const actions = useQuickActions()
  const accounts = (useAccounts().data ?? []).filter(a => !a.isHidden)
  const [query, setQuery] = useState('')
  const run = (f: () => void) => { onOpenChange(false); setQuery(''); setTimeout(f, 10) }
  const item = ({ value, onSelect, children }: ItemProps) => (
    <Command.Item key={value} value={value} onSelect={() => run(onSelect)} className="flex items-center gap-3 px-3 h-11 rounded-xl text-[14px] cursor-pointer data-[selected=true]:bg-soft">{children}</Command.Item>
  )
  const actionGroup = (
    <Command.Group heading="Acciones" className={GROUP}>
      {actions.map(a => item({ value: a.label, onSelect: () => runAction(a), children: <><a.icon size={17} />{a.label}</> }))}
    </Command.Group>
  )
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="overlay fixed inset-0 z-50 bg-black/40" />
        <D.Content aria-describedby={undefined} className="fixed z-50 left-1/2 top-[12vh] -translate-x-1/2 w-[min(560px,94vw)] bg-card rounded-3xl shadow-pop overflow-hidden">
          <D.Title className="sr-only">Buscar</D.Title>
          <Command label="Buscar" className="flex flex-col">
            <div className="flex items-center gap-3 px-5 border-b border-line">
              <Search size={18} className="text-mute" />
              <Command.Input autoFocus value={query} onValueChange={setQuery} placeholder="Busca o escribe una acción…" className="h-14 flex-1 bg-transparent outline-none focus-visible:outline-none text-[16px]" />
            </div>
            <Command.List className="max-h-[56vh] overflow-y-auto p-2">
              <Command.Empty className="p-6 text-center text-mute">Sin resultados</Command.Empty>
              {!query && actionGroup}
              {query.trim().length >= 2 && <Movements query={query} item={item} go={go} />}
              {accounts.length > 0 && (
                <Command.Group heading="Cuentas" className={GROUP}>
                  {accounts.map(a => item({ value: `cuenta ${a.name} ${a.bankName ?? ''} ${a.id}`, onSelect: () => go(`/cuentas/${a.id}`), children: a.name }))}
                </Command.Group>
              )}
              {query && <Records item={item} go={go} />}
              <Command.Group heading="Ir a" className={GROUP}>
                {NAV.map(i => item({ value: `ir ${i.label}`, onSelect: () => go(i.href), children: <><i.icon size={17} />{i.label}</> }))}
              </Command.Group>
              {query && actionGroup}
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

type Parts = { item: (p: ItemProps) => ReactNode; go: (href: string) => void }

// The server searches movements; the query goes into each value so cmdk's own filter keeps the results.
function Movements({ query, item, go }: Parts & { query: string }) {
  const [q, setQ] = useState('')
  useEffect(() => { const t = setTimeout(() => setQ(query.trim()), 250); return () => clearTimeout(t) }, [query])
  return q.length >= 2 ? <Found q={q} query={query} item={item} go={go} /> : null
}

function Found({ q, query, item, go }: Parts & { q: string; query: string }) {
  const { data } = useTransactions({ timePeriod: 'AllTime', fromDate: null, toDate: null, accountIds: [], categoryIds: [], types: [], searchText: q })
  const found = data?.transactions ?? []
  if (!found.length) return null
  const all = `/movimientos?${new URLSearchParams({ period: 'AllTime', q })}`
  return (
    <Command.Group heading="Movimientos" className={GROUP}>
      {found.slice(0, 5).map(t => item({ value: `${query} mov ${t.id}`, onSelect: () => go(all), children: <><span className="flex-1 truncate">{txTitle(t)}</span><span className="text-mute text-[12px]">{fdate(txDay(t))}</span><span className="num font-semibold">{money(t.amount ?? 0)}</span></> }))}
      {item({ value: `${query} ver todos`, onSelect: () => go(all), children: <span className="text-brand2 font-semibold">Ver todos en Movimientos</span> })}
    </Command.Group>
  )
}

// Loaded only once something is typed.
function Records({ item, go }: Parts) {
  const goals = useGoals().data ?? []
  const loans = useLoans().data ?? []
  const recurring = useRecurring().data ?? []
  const categories = (useCategories().data ?? []).filter(c => !c.isHidden && !c.isSystem)
  const group = (heading: string, rows: ItemProps[]) => rows.length > 0 && <Command.Group heading={heading} className={GROUP}>{rows.map(item)}</Command.Group>
  return (
    <>
      {group('Metas', goals.map(g => ({ value: `meta ${g.name} ${g.id}`, onSelect: () => go('/planear/metas'), children: g.name })))}
      {group('Préstamos', loans.map(l => ({ value: `préstamo ${l.contactName} ${l.description ?? ''} ${l.id}`, onSelect: () => go(`/prestamos/${l.id}`), children: l.contactName })))}
      {group('Recurrentes', recurring.map(r => ({ value: `recurrente ${r.name} ${r.id}`, onSelect: () => go('/planear/recurrentes'), children: r.name })))}
      {group('Categorías', categories.map(c => ({ value: `categoría ${systemName(c.name ?? '')} ${c.id}`, onSelect: () => go(`/movimientos?period=AllTime&cat=${c.id}`), children: systemName(c.name ?? '') })))}
    </>
  )
}
