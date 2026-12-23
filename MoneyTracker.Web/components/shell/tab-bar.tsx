'use client'
import { MoreHorizontal, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { usePendingEmails } from '@/lib/api/email-import'
import { useHasFeature } from '@/lib/api/use-profile'
import { cx } from '@/lib/cx'
import { isActive, MORE_KEYS, NAV } from '@/lib/nav'

const TABS = ['inicio', 'movimientos', 'planear'].map(k => NAV.find(i => i.key === k)!)
const tabCls = (on: boolean) => cx('flex flex-col items-center gap-1 text-[11px] font-semibold py-1', on ? 'text-brand2' : 'text-mute')

export function TabBar({ onNew, onMore }: { onNew: () => void; onMore: () => void }) {
  const pathname = usePathname()
  const pending = usePendingEmails(useHasFeature('email_import')).data?.length ?? 0
  const moreActive = NAV.some(i => MORE_KEYS.includes(i.key) && isActive(i, pathname))
  const link = (item: (typeof TABS)[number]) => {
    const on = isActive(item, pathname)
    return (
      <Link key={item.key} href={item.href} aria-current={on ? 'page' : undefined} className={tabCls(on)}>
        <span className="relative">
          <item.icon size={22} strokeWidth={on ? 2.4 : 1.8} />
          {item.key === 'movimientos' && pending > 0 && <span className="absolute -top-1.5 -right-3 min-w-4 h-4 px-1 rounded-full bg-warn text-white text-[10px] font-bold grid place-items-center" aria-label={`${pending} por revisar`}>{pending}</span>}
        </span>
        {item.label}
      </Link>
    )
  }
  return (
    <nav aria-label="Principal" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur border-t border-line px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 grid grid-cols-5 items-end">
      {link(TABS[0]!)}
      {link(TABS[1]!)}
      <button type="button" onClick={onNew} aria-label="Nuevo movimiento" className="mx-auto -mt-6 w-14 h-14 rounded-full bg-lime text-[#0b1b3a] grid place-items-center shadow-pop"><Plus size={26} strokeWidth={2.5} /></button>
      {link(TABS[2]!)}
      <button type="button" onClick={onMore} className={tabCls(moreActive)}><MoreHorizontal size={22} />Más</button>
    </nav>
  )
}
