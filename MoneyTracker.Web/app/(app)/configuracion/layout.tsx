import type { ReactNode } from 'react'
import { SettingsNav } from '@/components/settings/settings-nav'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[220px_1fr] gap-6 items-start">
      <SettingsNav />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
