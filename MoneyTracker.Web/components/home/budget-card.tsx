'use client'
import Link from 'next/link'
import { Avatar, Bar, Card } from '@/components/ui'
import type { DashboardWidgets } from '@/lib/api/dashboard'
import { today } from '@/lib/dates'
import { money } from '@/lib/money'

// Share of the month already gone (0..1): where the "time" marker sits on the bar.
const monthElapsed = (): number => {
  const now = today()
  const [y, m, d] = now.split('-').map(Number) as [number, number, number]
  return d / new Date(y, m, 0).getDate()
}
const mask = (hide: boolean, v: string) => (hide ? '••••' : v)

export function BudgetCard({ w, hide, className }: { w: DashboardWidgets; hide: boolean; className?: string }) {
  const b = w.budgetSummary
  if (!b.budgetedCategoryCount) {
    return (
      <Card className={`p-6 ${className ?? ''}`}>
        <div className="font-bold">Presupuesto del mes</div>
        <p className="text-mute text-[14px] mt-2">Aún no tienes presupuestos para este mes.</p>
        <Link href="/planear/presupuestos" className="inline-block mt-3 text-[14px] font-semibold text-brand2 dark:text-lime">Crear presupuestos</Link>
      </Card>
    )
  }
  const left = b.totalRemaining
  const time = monthElapsed()
  const ratio = b.totalBudgeted > 0 ? b.totalUsed / b.totalBudgeted : b.totalUsed > 0 ? 2 : 0
  return (
    <Card className={`p-6 ${className ?? ''}`}>
      <div className="flex items-center justify-between">
        <div className="text-mute text-[14px] font-semibold">Presupuesto del mes</div>
        <Link href="/planear/presupuestos" className="text-[13px] font-semibold text-brand2 dark:text-lime">Detalle</Link>
      </div>
      <div className="flex items-end gap-2 mt-1">
        <span className={`num text-[32px] font-extrabold tracking-tight ${left < 0 ? 'text-neg' : ''}`}>{mask(hide, money(left, { whole: true, sign: left < 0 }))}</span>
        <span className="text-mute text-[14px] mb-2">{left < 0 ? 'excedido' : 'disponibles'}</span>
      </div>
      <Bar value={ratio} marker={time} className="mt-2" tone={ratio > 1 ? 'neg' : ratio > 0.8 ? 'warn' : 'brand'} label={`${Math.round(ratio * 100)}% gastado, ${Math.round(time * 100)}% del mes`} />
      <div className="text-mute text-[13px] mt-2">de {mask(hide, money(b.totalBudgeted, { whole: true }))} · {w.cashFlow.daysLeftInMonth} días restantes</div>
      <ul className="mt-5 flex flex-col gap-3.5">
        {b.topCategories.slice(0, 4).map(c => {
          const v = c.budgetAmount > 0 ? c.usedAmount / c.budgetAmount : c.usedAmount > 0 ? 2 : 0
          return (
            <li key={c.categoryName} className="flex items-center gap-3">
              <Avatar size={34} name={c.categoryName} color={c.categoryColor || undefined} />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2 text-[14px]">
                  <span className="font-semibold truncate">{c.categoryName}</span>
                  <span className={`num font-semibold ${v > 1 ? 'text-neg' : v > 0.8 ? 'text-warn' : 'text-mute'}`}>{mask(hide, money(c.usedAmount, { whole: true }))} / {mask(hide, money(c.budgetAmount, { whole: true }))}</span>
                </div>
                <Bar value={v} tone={v > 1 ? 'neg' : v > 0.8 ? 'warn' : 'brand'} className="mt-1.5 h-1.5" label={`${c.categoryName} ${Math.round(v * 100)}%`} />
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-5 text-[13px] text-mute">Gasto diario promedio <span className="num font-semibold text-ink">{mask(hide, money(w.cashFlow.dailyBurnRate))}</span></div>
    </Card>
  )
}
