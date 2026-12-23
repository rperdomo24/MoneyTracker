'use client'
import { LogOut, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Btn, IconBtn, UserAvatar } from '@/components/ui'
import { BrandMark } from '@/components/ui/brand-mark'
import { signOut } from '@/lib/api/auth-client'
import { useHasFeature, useProfile } from '@/lib/api/use-profile'
import { usePendingEmails } from '@/lib/api/email-import'
import { cx } from '@/lib/cx'
import { isActive, NAV } from '@/lib/nav'

export function Sidebar({ onNew }: { onNew: () => void }) {
  const pathname = usePathname()
  const { data: profile } = useProfile()
  // Emails waiting to become movements.
  const pending = usePendingEmails(useHasFeature('email_import')).data?.length ?? 0
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[248px] flex-col px-4 py-6 bg-card border-r border-line">
      <div className="flex items-center gap-2.5 px-2 mb-8">
        <BrandMark />
        <span className="text-[17px] font-extrabold tracking-tight">MoneyTracker</span>
      </div>
      <Btn v="primary" className="mb-6 w-full" onClick={onNew}><Plus size={18} />Nuevo movimiento</Btn>
      <nav className="flex flex-col gap-1" aria-label="Principal">
        {NAV.map(item => {
          const active = isActive(item, pathname)
          return (
            <Link key={item.key} href={item.href} aria-current={active ? 'page' : undefined}
              className={cx('flex items-center gap-3 h-11 px-3 rounded-2xl font-semibold text-[15px] transition', active ? 'bg-brand text-white' : 'text-mute hover:bg-soft hover:text-ink')}>
              <item.icon size={19} />{item.label}
              {item.key === 'movimientos' && pending > 0 && <span className="ml-auto text-[11px] font-bold rounded-full px-2 py-0.5 bg-warn/15 text-warn" aria-label={`${pending} por revisar`}>{pending}</span>}
            </Link>
          )
        })}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 px-2">
        <UserAvatar name={profile?.displayName || profile?.email} src={profile?.avatarDataUrl} />
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold truncate">{profile?.displayName}</div>
          <div className="text-[12px] text-mute truncate">{profile?.email}</div>
        </div>
        <IconBtn label="Cerrar sesión" onClick={() => void signOut()}><LogOut size={18} /></IconBtn>
      </div>
    </aside>
  )
}
