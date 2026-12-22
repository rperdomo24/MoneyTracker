'use client'
import Link from 'next/link'
import { useMemo } from 'react'
import { Card, Section } from '@/components/ui'
import { useTransactions } from '@/lib/api/queries'
import { toApiFilter } from '@/lib/filters'
import { byRecency, collapseTransfers } from '@/lib/transactions'
import { useTxForm } from '@/components/tx/tx-form-context'
import { TxRows } from '@/components/tx/tx-rows'
import { Async } from '@/components/ui'

const LAST_30_DAYS = toApiFilter({ period: 'Last30Days', from: '', to: '', acc: [], cat: [], kind: '', q: '' })

export function RecentCard({ className }: { className?: string }) {
  const { openDetail } = useTxForm()
  const q = useTransactions(useMemo(() => LAST_30_DAYS, []))
  return (
    <Section title="Movimientos recientes" className={className} action={<Link href="/movimientos" className="text-[14px] font-semibold text-brand2 dark:text-lime">Ver todo</Link>}>
      <Async query={q}>
        {s => {
          const rows = collapseTransfers([...(s.transactions ?? [])].sort(byRecency)).slice(0, 5)
          return rows.length
            ? <Card className="p-2"><TxRows txs={rows} onOpen={openDetail} /></Card>
            : <Card className="p-8 text-center text-mute">Aún no hay movimientos en los últimos 30 días.</Card>
        }}
      </Async>
    </Section>
  )
}
