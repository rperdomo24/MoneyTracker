'use client'
import Link from 'next/link'
import { Avatar, Bar, Card, Ring } from '@/components/ui'
import type { DashboardWidgets } from '@/lib/api/dashboard'
import { money } from '@/lib/money'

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
  return (
    <Card className={`p-6 ${className ?? ''}`}>
      <div className="flex items-center gap-5">
        <Ring value={b.progressPercent / 100} size={104} label={`${b.progressPercent}%`} sub="usado" />
        <div className="min-w-0">
          <div className="text-mute text-[14px] font-semibold">Te quedan</div>
          <div className="num text-[26px] font-extrabold tracking-tight">{mask(hide, money(b.totalRemaining))}</div>
          <div className="text-mute text-[13px]">de {mask(hide, money(b.totalBudgeted))} · {w.cashFlow.daysLeftInMonth} días restantes</div>
        </div>
      </div>
      <ul className="mt-5 space-y-3">
        {b.topCategories.slice(0, 3).map(c => (
          <li key={c.categoryName}>
            <div className="flex items-center gap-2 text-[14px]"><Avatar size={24} name={c.categoryName} color={c.categoryColor || undefined} /><span className="font-semibold truncate flex-1">{c.categoryName}</span><span className="num text-mute">{mask(hide, money(c.usedAmount))} de {mask(hide, money(c.budgetAmount))}</span></div>
            <Bar value={c.progressPercent / 100} tone={c.isOverBudget ? 'neg' : c.isNearLimit ? 'warn' : 'brand'} className="mt-1.5" label={`${c.categoryName} ${c.progressPercent}%`} />
          </li>
        ))}
      </ul>
      <div className="mt-5 text-[13px] text-mute">Gasto diario promedio <span className="num font-semibold text-ink">{mask(hide, money(w.cashFlow.dailyBurnRate))}</span></div>
    </Card>
  )
}
