import { Amount } from '@/components/ui'
import { fdate, rel, today } from '@/lib/dates'
import { groupByDay, kindOf, txTime, txTitle } from '@/lib/transactions'
import type { Transaction } from '@/lib/api/types'
import { TxIcon } from './tx-icon'

const dayLabel = (day: string) => {
  const r = rel(day, today())
  return r === 'Hoy' || r === 'Ayer' ? r : fdate(day, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())
}

export function TxRows({ txs, onOpen }: { txs: Transaction[]; onOpen?: (t: Transaction) => void }) {
  return (
    <div className="space-y-5">
      {groupByDay(txs).map(g => (
        <section key={g.day} aria-label={dayLabel(g.day)}>
          <h3 className="text-[13px] font-bold text-mute mb-2 px-1" suppressHydrationWarning>{dayLabel(g.day)}</h3>
          <div className="bg-card rounded-3xl shadow-card divide-y divide-line">
            {g.items.map(t => (
              <button key={t.id} type="button" onClick={() => onOpen?.(t)} className="w-full flex items-center gap-3 p-3 pl-4 text-left first:rounded-t-3xl last:rounded-b-3xl hover:bg-soft transition">
                <TxIcon t={t} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[15px] truncate">{txTitle(t)}</div>
                  <div className="text-mute text-[13px] truncate">{[t.category?.name, t.account?.name, txTime(t) === '00:00' ? '' : txTime(t)].filter(Boolean).join(' · ')}</div>
                </div>
                <Amount value={t.amount ?? 0} type={kindOf(t)} className="text-[15px]" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
