'use client'
import { Gift, Plug, Store, Tag, ToggleRight, User, UserPlus, Wand2, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useProfile } from '@/lib/api/use-profile'
import { cx } from '@/lib/cx'

export const SETTINGS_ITEMS: readonly (readonly [href: string, label: string, icon: LucideIcon])[] = [
  ['/configuracion/categorias', 'Categorías', Tag], ['/configuracion/comercios', 'Comercios', Store], ['/configuracion/reglas', 'Reglas', Wand2],
  ['/configuracion/beneficios', 'Beneficios', Gift], ['/configuracion/integraciones', 'Integraciones', Plug], ['/configuracion/perfil', 'Perfil', User],
]

const ADMIN_ITEMS = [['/configuracion/invitar', 'Invitar', UserPlus], ['/configuracion/funciones', 'Funciones', ToggleRight]] as const

// Vertical menu on large screens, a scrolling row on small ones.
export function SettingsNav() {
  const pathname = usePathname()
  const admin = useProfile().data?.canManageFeatures
  return (
    <nav aria-label="Secciones" className="flex lg:flex-col gap-1 overflow-x-auto no-sb -mx-4 px-4 lg:mx-0 lg:px-0 mb-5 lg:mb-0">
      {(admin ? [...SETTINGS_ITEMS, ...ADMIN_ITEMS] : SETTINGS_ITEMS).map(([href, label, Icon]) => {
        const on = pathname === href
        return (
          <Link key={href} href={href} aria-current={on ? 'page' : undefined}
            className={cx('flex items-center gap-2.5 h-11 px-3.5 rounded-2xl font-semibold text-[14px] whitespace-nowrap transition', on ? 'bg-card shadow-card text-ink' : 'text-mute hover:bg-soft')}>
            <Icon size={17} />{label}
          </Link>
        )
      })}
    </nav>
  )
}
