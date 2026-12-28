import { Check } from 'lucide-react'
import { Amount, Btn } from '@/components/ui'
import { cx } from '@/lib/cx'
import { fdate, rel, today } from '@/lib/dates'
import { systemName } from '@/lib/system-names'
import { collapseTransfers, dayTotals, groupByDay, kindOf, transferLabel, txTime, txTitle } from '@/lib/transactions'
import { money } from '@/lib/money'
import type { Transaction } from '@/lib/api/types'
import { TxIcon } from './tx-icon'

const dayLabel = (day: string) => {
  const r = rel(day, today())
  return r === 'Hoy' || r === 'Ayer' ? r : fdate(day, { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())
}

function DayTotals({ items }: { items: Transaction[] }) {
  const { expense, income } = dayTotals(items)
  if (!expense && !income) return null
  return <span className="num font-semibold">{expense ? `−${money(expense)}` : ''}{expense && income ? '  ' : ''}{income ? `+${money(income)}` : ''}</span>
}

// With `selection`, a row toggles instead of opening: the list is in "select several" mode.
export type Selection = { ids: ReadonlySet<number>; toggle: (t: Transaction) => void }

const subtitle = (t: Transaction, byId: ReadonlyMap<number, Transaction>): string => {
  const kind = kindOf(t)
  if (kind === 'adjustment') return `${t.category?.systemCategoryCode?.startsWith('INITIAL_BALANCE') ? 'Saldo inicial' : 'Ajuste'} · no es ingreso ni gasto`
  if (kind === 'transfer') return transferLabel(t, byId)
  return [systemName(t.category?.name ?? ''), t.account?.name, txTime(t) === '00:00' ? '' : txTime(t)].filter(Boolean).join(' · ')
}

// `limit` paints whole days until at least that many rows, so day totals and transfer pairs stay complete.
export function TxRows({ txs, onOpen, selection, limit = Infinity, onMore, hideDays }: { txs: Transaction[]; onOpen?: (t: Transaction) => void; selection?: Selection; limit?: number; onMore?: () => void; hideDays?: boolean }) {
  const byId = new Map(txs.map(t => [t.id!, t] as const))
  const days = groupByDay(collapseTransfers(txs))
  let end = 0
  for (let rows = 0; end < days.length && rows < limit; end++) rows += days[end]!.items.length
  const hidden = days.slice(end).reduce((n, g) => n + g.items.length, 0)
  return (
    <div className="space-y-5">
      {days.slice(0, end).map(g => (
        <section key={g.day} aria-label={dayLabel(g.day)}>
          {!hideDays && (
            <div className="flex justify-between gap-3 mb-2 px-1 text-[13px] font-bold text-mute">
              <h3 suppressHydrationWarning>{dayLabel(g.day)}</h3>
              <DayTotals items={g.items} />
            </div>
          )}
          <div className="bg-card rounded-3xl shadow-card divide-y divide-line">
            {g.items.map(t => {
              const picked = selection?.ids.has(t.id!) ?? false
              // Adjustments (opening balance, "ajuste de saldo") are never edited or removed from the list.
              const locked = !!selection && kindOf(t) === 'adjustment'
              return (
                <button key={t.id} type="button" disabled={locked} aria-pressed={selection ? picked : undefined} onClick={() => (selection ? selection.toggle(t) : onOpen?.(t))}
                  className={cx('w-full flex items-center gap-3 p-3 pl-4 text-left first:rounded-t-3xl last:rounded-b-3xl hover:bg-soft transition disabled:opacity-40 disabled:hover:bg-transparent', picked && 'bg-soft')}>
                  {selection && (
                    <span aria-hidden="true" className={cx('grid place-items-center w-6 h-6 rounded-full border-2 shrink-0', picked ? 'bg-brand border-brand text-white' : 'border-line')}>{picked && <Check size={14} strokeWidth={3} />}</span>
                  )}
                  <TxIcon t={t} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[15px] truncate">{txTitle(t)}</div>
                    <div className="text-mute text-[13px] truncate">{subtitle(t, byId)}</div>
                  </div>
                  <Amount value={t.amount ?? 0} type={kindOf(t)} className="text-[15px]" />
                </button>
              )
            })}
          </div>
        </section>
      ))}
      {hidden > 0 && <div className="flex justify-center"><Btn onClick={onMore}>Ver más ({hidden})</Btn></div>}
    </div>
  )
}
