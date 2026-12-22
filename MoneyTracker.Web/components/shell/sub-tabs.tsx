'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from '@/lib/cx'

export function SubTabs({ tabs }: { tabs: readonly (readonly [href: string, label: string])[] }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Secciones" className="flex gap-1 overflow-x-auto no-sb mb-5 p-1 bg-soft rounded-2xl w-fit max-w-full">
      {tabs.map(([href, label]) => {
        const on = pathname === href
        return (
          <Link key={href} href={href} aria-current={on ? 'page' : undefined}
            className={cx('h-9 px-4 grid place-items-center rounded-xl text-[13px] font-semibold whitespace-nowrap transition', on ? 'bg-card text-ink shadow-sm' : 'text-mute hover:text-ink')}>{label}</Link>
        )
      })}
    </nav>
  )
}
