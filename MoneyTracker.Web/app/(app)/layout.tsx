import type { ReactNode } from 'react'
import { QueryProvider } from '@/lib/api/query-provider'

export default function AppLayout({ children }: { children: ReactNode }) {
  return <QueryProvider>{children}</QueryProvider>
}
