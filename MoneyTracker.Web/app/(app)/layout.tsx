import type { ReactNode } from 'react'
import { AppShell } from '@/components/shell/app-shell'
import { QueryProvider } from '@/lib/api/query-provider'

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <AppShell>{children}</AppShell>
    </QueryProvider>
  )
}
