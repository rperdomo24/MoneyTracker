'use client'
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Btn, Card } from '@/components/ui'

// Loading / error-with-retry wrapper so each Inicio block fails on its own instead of blanking the page.
export function Async<T>({ query, children, className }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; className?: string }) {
  if (query.isPending) {
    return (
      <Card className={className}>
        <div className="p-6 flex flex-col gap-3 animate-pulse" role="status">
          <span className="sr-only">Cargando…</span>
          {['w-1/3', 'w-2/3', 'w-1/2'].map(w => <span key={w} aria-hidden="true" className={`h-4 rounded-full bg-current opacity-10 ${w}`} />)}
        </div>
      </Card>
    )
  }
  if (query.isError) {
    return (
      <Card className={className}>
        <div className="text-center py-8 px-4">
          <p role="alert" className="text-neg font-semibold mb-3">{query.error.message}</p>
          <Btn onClick={() => void query.refetch()}>Reintentar</Btn>
        </div>
      </Card>
    )
  }
  return <>{children(query.data)}</>
}
