import type { ReactNode } from 'react'
import { SubTabs } from '@/components/shell/sub-tabs'

const TABS = [['/configuracion/categorias', 'Categorías'], ['/configuracion/comercios', 'Comercios'], ['/configuracion/reglas', 'Reglas'], ['/configuracion/beneficios', 'Beneficios'], ['/configuracion/integraciones', 'Integraciones'], ['/configuracion/perfil', 'Perfil']] as const

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <SubTabs tabs={TABS} />
      {children}
    </>
  )
}
