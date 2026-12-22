'use client'
import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Avatar, Btn, Card, Seg, Switch } from '@/components/ui'
import { PANEL_TABS, creditUse, defaultColor, panelGroups } from '@/lib/accounts'
import { toggleNetWorth } from '@/lib/api/accounts'
import { useDashboardSummary } from '@/lib/api/dashboard'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { keys, useAccounts } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { money } from '@/lib/money'

function Row({ a, active, busy, onNavigate, onToggle }: { a: Account; active: boolean; busy: boolean; onNavigate?: () => void; onToggle: () => void }) {
  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const balance = a.currentBalance ?? 0
  const use = a.type === 'Credit' ? creditUse(a) : null
  return (
    <div className={cx('flex items-center gap-2.5 p-2 rounded-2xl', !a.includeInNetWorth && 'opacity-55', active && 'bg-brand2/10')}>
      <Link href={`/cuentas/${a.id}`} onClick={onNavigate} aria-current={active ? 'page' : undefined} className="flex items-center gap-2.5 flex-1 min-w-0">
        <Avatar size={38} color={a.color || defaultColor(a.type)} icon={<Icon size={17} />} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-[14px] truncate">{a.name}</span>
          {use != null
            ? <span className="block h-1 rounded-full bg-soft mt-1.5 w-20" role="img" aria-label={`Uso del crédito ${Math.round(use * 100)}%`}><span className={cx('block h-full rounded-full', use > 0.8 ? 'bg-neg' : use > 0.5 ? 'bg-warn' : 'bg-brand2')} style={{ width: `${Math.min(100, use * 100)}%` }} /></span>
            : <span className="block text-mute text-[12px] truncate">{a.bankName || ' '}</span>}
        </span>
        <span className={cx('num font-bold text-[14px]', balance < 0 && 'text-neg')}>{money(balance)}</span>
      </Link>
      <Switch checked={!!a.includeInNetWorth} onChange={onToggle} disabled={busy} label={`Contar ${a.name} en el balance global`} />
    </div>
  )
}

// "Mis cuentas": headline from the dashboard summary, then every account with a switch to count it in the global balance.
export function AccountsList({ onNavigate }: { onNavigate?: () => void }) {
  const qc = useQueryClient()
  const pathname = usePathname()
  const { data, isPending, isError, error, refetch } = useAccounts()
  const summary = useDashboardSummary()
  const [tab, setTab] = useState<(typeof PANEL_TABS)[number][0]>('all')
  const [busy, setBusy] = useState(false)

  async function toggle(a: Account) {
    const flip = async () => {
      setBusy(true)
      try {
        await toggleNetWorth(a.id!)
        await Promise.all([qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.dashboard })])
        return true
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'No se pudo cambiar la cuenta.')
        return false
      } finally {
        setBusy(false)
      }
    }
    if (await flip()) toast(`${a.name} ${a.includeInNetWorth ? 'ya no cuenta' : 'ahora cuenta'} en el balance`, { action: { label: 'Deshacer', onClick: () => void flip() } })
  }

  if (isPending) return <p className="text-mute text-center py-12" role="status">Cargando…</p>
  if (isError) return <div className="text-center py-8"><p role="alert" className="text-neg font-semibold mb-3">{error.message}</p><Btn onClick={() => void refetch()}>Reintentar</Btn></div>
  const visible = data.filter(a => !a.isHidden)
  if (!visible.length) return <p className="text-mute text-center py-12">Aún no tienes cuentas.</p>
  const s = summary.data
  return (
    <div>
      <div className="rounded-3xl bg-brand text-white p-5">
        <div className="text-white/70 text-[13px] font-semibold">Balance global</div>
        <div className="num text-[34px] font-extrabold tracking-tight">{s ? money(s.netWorth) : '—'}</div>
        <div className="text-[13px] text-lime font-semibold">{visible.filter(a => a.includeInNetWorth).length} de {visible.length} cuentas incluidas</div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="rounded-2xl bg-white/10 p-3"><div className="text-white/65 text-[12px]">Tengo</div><div className="num font-bold">{s ? money(s.totalAssets) : '—'}</div></div>
          <div className="rounded-2xl bg-white/10 p-3"><div className="text-white/65 text-[12px]">Debo</div><div className="num font-bold">{s ? money(-Math.abs(s.totalLiabilities)) : '—'}</div></div>
        </div>
      </div>
      <Seg value={tab} onChange={setTab} options={PANEL_TABS} className="w-full mt-4 [&>button]:flex-1" />
      {panelGroups(visible, tab).map(g => (
        <section key={g.title} aria-label={g.title} className="mt-4">
          <div className="flex justify-between text-[13px] font-semibold text-mute mb-2 px-1"><h3>{g.title}</h3><span className="num">{money(g.subtotal)}</span></div>
          <Card className="p-1.5">{g.list.map(a => <Row key={a.id} a={a} active={pathname === `/cuentas/${a.id}`} busy={busy} onNavigate={onNavigate} onToggle={() => void toggle(a)} />)}</Card>
        </section>
      ))}
      <Link href="/cuentas" onClick={onNavigate} className="mt-5 flex h-11 w-full items-center justify-center rounded-2xl bg-soft font-semibold hover:bg-line transition">Administrar cuentas</Link>
    </div>
  )
}
