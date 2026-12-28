import { money } from '@/lib/money'
import type { Transaction } from '@/lib/api/types'
import { dayTotals, kindOf } from '@/lib/transactions'

// What the ticked rows add up to. There is no API total for a hand-picked set, so it is summed here, in cents.
export function SelectionTotals({ items }: { items: Transaction[] }) {
  const { expense, income } = dayTotals(items)
  const net = (Math.round(income * 100) - Math.round(expense * 100)) / 100
  const skipped = items.filter(t => kindOf(t) === 'transfer').length
  return (
    <div role="group" aria-label="Totales de lo seleccionado" className="w-full">
      <div className="grid grid-cols-3 gap-2">
        {([['Gastos', -expense, ''], ['Ingresos', income, 'text-pos'], ['Neto', net, net < 0 ? 'text-neg' : '']] as const).map(([label, v, cls]) => (
          <div key={label} className="rounded-2xl bg-soft px-3 py-2 min-w-0">
            <div className="text-[12px] font-semibold text-mute truncate">{label}<span className="hidden sm:inline"> seleccionados</span></div>
            <div className={`num text-[16px] sm:text-[20px] font-extrabold truncate ${cls}`}>{money(v, { sign: label !== 'Gastos' })}</div>
          </div>
        ))}
      </div>
      {skipped > 0 && <p className="text-mute text-[12px] mt-1">{skipped === 1 ? '1 transferencia no suma' : `${skipped} transferencias no suman`}</p>}
    </div>
  )
}
