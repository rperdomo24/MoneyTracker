import { BarChart3, CalendarDays, CreditCard, Handshake, Home, List, Settings, Target, type LucideIcon } from 'lucide-react'

export type NavItem = { key: string; href: string; label: string; icon: LucideIcon; prefix: string }

// `href` is where the link goes; `prefix` is the path that keeps it highlighted (sections have sub-routes).
export const NAV: NavItem[] = [
  { key: 'inicio', href: '/', label: 'Inicio', icon: Home, prefix: '/' },
  { key: 'movimientos', href: '/movimientos', label: 'Movimientos', icon: List, prefix: '/movimientos' },
  { key: 'planear', href: '/planear/presupuestos', label: 'Planear', icon: Target, prefix: '/planear' },
  { key: 'cuentas', href: '/cuentas', label: 'Tarjetas y cuentas', icon: CreditCard, prefix: '/cuentas' },
  { key: 'prestamos', href: '/prestamos', label: 'Préstamos', icon: Handshake, prefix: '/prestamos' },
  { key: 'calendario', href: '/calendario', label: 'Calendario', icon: CalendarDays, prefix: '/calendario' },
  { key: 'reportes', href: '/reportes', label: 'Reportes', icon: BarChart3, prefix: '/reportes' },
  { key: 'configuracion', href: '/configuracion/categorias', label: 'Configuración', icon: Settings, prefix: '/configuracion' },
]

export const MORE_KEYS = ['cuentas', 'prestamos', 'calendario', 'reportes', 'configuracion']

export const isActive = (item: NavItem, pathname: string) =>
  item.prefix === '/' ? pathname === '/' : pathname === item.prefix || pathname.startsWith(item.prefix + '/')

export function pageTitle(pathname: string): string {
  if (pathname.startsWith('/cuentas/')) return 'Cuenta'
  if (pathname.startsWith('/prestamos/')) return 'Préstamo'
  return NAV.find(i => isActive(i, pathname))?.label ?? ''
}

// Detail routes show a back button.
export const hasBack = (pathname: string) => pathname.startsWith('/cuentas/') || pathname.startsWith('/prestamos/')
