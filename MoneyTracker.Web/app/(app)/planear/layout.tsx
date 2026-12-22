import type { ReactNode } from 'react'
import { SubTabs } from '@/components/shell/sub-tabs'

const TABS = [['/planear/presupuestos', 'Presupuestos'], ['/planear/metas', 'Metas'], ['/planear/recurrentes', 'Recurrentes']] as const

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <SubTabs tabs={TABS} />
      {children}
    </>
  )
}
