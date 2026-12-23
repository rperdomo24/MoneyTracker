'use client'
import { ArrowLeft, Bell, ChevronRight, Search, Wallet } from 'lucide-react'
import { useRouter, usePathname } from 'next/navigation'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { IconBtn } from '@/components/ui'
import { useDashboardSummary } from '@/lib/api/dashboard'
import { useUnreadCount } from '@/lib/api/notifications'
import { useProfile } from '@/lib/api/use-profile'
import { money } from '@/lib/money'
import { fdate, today } from '@/lib/dates'
import { hasBack, pageTitle } from '@/lib/nav'
import { useAccounts } from '@/lib/api/queries'
import { useShell } from './shell-context'

export function TopBar() {
  const pathname = usePathname()
  const router = useRouter()
  const shell = useShell()
  const { data: profile } = useProfile()
  const summary = useDashboardSummary()
  const unread = useUnreadCount().data ?? 0
  const home = pathname === '/'
  const first = profile?.displayName?.trim().split(/\s+/)[0]
  // An account page is titled with the account's name, as stored.
  const accountId = /^\/cuentas\/(\d+)/.exec(pathname)?.[1]
  const accountName = useAccounts().data?.find(a => String(a.id) === accountId)?.name
  const title = accountName ?? (home ? (first ? `Hola, ${first}` : 'Hola') : pageTitle(pathname))
  return (
    <header className="flex items-center gap-2 py-5 lg:py-7">
      {hasBack(pathname) && <IconBtn label="Volver" onClick={() => router.back()} className="bg-card shadow-card"><ArrowLeft size={19} /></IconBtn>}
      <div className="flex-1 min-w-0">
        <h1 className="text-[26px] lg:text-[30px] font-extrabold tracking-tight truncate">{title}</h1>
        {home && <p className="text-mute text-[14px]" suppressHydrationWarning>{fdate(today(), { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}</p>}
      </div>
      {!shell.pinned && (
        <button type="button" onClick={shell.openAccounts} aria-label="Mis cuentas" className="hidden sm:flex items-center gap-2 h-10 pl-3 pr-2 rounded-full bg-card shadow-card font-semibold text-[14px]">
          <Wallet size={16} className="text-mute" />{summary.data ? <span className="num">{money(summary.data.netWorth)}</span> : 'Mis cuentas'}<ChevronRight size={16} className="text-mute" />
        </button>
      )}
      <IconBtn label="Buscar (⌘K)" onClick={shell.openSearch} className="bg-card shadow-card"><Search size={19} /></IconBtn>
      <ThemeToggle className="bg-card shadow-card hidden sm:grid" />
      <IconBtn label={unread ? `Notificaciones: ${unread} sin leer` : 'Notificaciones'} onClick={shell.openNotifications} className="bg-card shadow-card relative">
        <Bell size={19} />{unread > 0 && <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-neg text-white text-[10px] font-bold grid place-items-center" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </IconBtn>
    </header>
  )
}
