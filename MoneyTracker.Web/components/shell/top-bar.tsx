'use client'
import { ArrowLeft, Bell, ChevronRight, Search, Wallet } from 'lucide-react'
import { useRouter, usePathname } from 'next/navigation'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { IconBtn } from '@/components/ui'
import { useProfile } from '@/lib/api/use-profile'
import { fdate, today } from '@/lib/dates'
import { hasBack, pageTitle } from '@/lib/nav'
import { useShell } from './shell-context'

export function TopBar() {
  const pathname = usePathname()
  const router = useRouter()
  const shell = useShell()
  const { data: profile } = useProfile()
  const home = pathname === '/'
  const first = profile?.displayName?.trim().split(/\s+/)[0]
  const title = home ? (first ? `Hola, ${first}` : 'Hola') : pageTitle(pathname)
  return (
    <header className="flex items-center gap-2 py-5 lg:py-7">
      {hasBack(pathname) && <IconBtn label="Volver" onClick={() => router.back()} className="bg-card shadow-card"><ArrowLeft size={19} /></IconBtn>}
      <div className="flex-1 min-w-0">
        <h1 className="text-[26px] lg:text-[30px] font-extrabold tracking-tight truncate">{title}</h1>
        {home && <p className="text-mute text-[14px]" suppressHydrationWarning>{fdate(today(), { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}</p>}
      </div>
      {!shell.pinned && (
        <button type="button" onClick={shell.openAccounts} className="hidden sm:flex items-center gap-2 h-10 pl-3 pr-2 rounded-full bg-card shadow-card font-semibold text-[14px]">
          <Wallet size={16} className="text-mute" />Mis cuentas<ChevronRight size={16} className="text-mute" />
        </button>
      )}
      <IconBtn label="Buscar (⌘K)" onClick={shell.openSearch} className="bg-card shadow-card"><Search size={19} /></IconBtn>
      <ThemeToggle className="bg-card shadow-card hidden sm:grid" />
      <IconBtn label="Notificaciones" onClick={shell.openNotifications} className="bg-card shadow-card"><Bell size={19} /></IconBtn>
    </header>
  )
}
