'use client'
import Link from 'next/link'
import { Avatar, Bar, Card, Seg } from '@/components/ui'
import { useBudgets } from '@/lib/api/budgets'
import type { DashboardWidgets } from '@/lib/api/dashboard'
import { fortnightView, type CardView } from '@/lib/budgets'
import { half as halfOf, today } from '@/lib/dates'
import { useLocalPref } from '@/lib/hooks/local-pref'
import { money } from '@/lib/money'

type Mode = 'month' | 'fortnight'
const MODES = [['month', 'Mes'], ['fortnight', 'Quincena']] as const
const mask = (hide: boolean, v: string) => (hide ? '••••' : v)

// Share of the month already gone (0..1): where the "time" marker sits on the bar.
function monthTime(): number {
  const [y, m, d] = today().split('-').map(Number) as [number, number, number]
  return d / new Date(y, m, 0).getDate()
}

function monthView(w: DashboardWidgets): CardView | null {
  const b = w.budgetSummary
  if (!b.budgetedCategoryCount) return null
  return {
    budgeted: b.totalBudgeted, used: b.totalUsed, left: b.totalRemaining, time: monthTime(), daysLeft: w.cashFlow.daysLeftInMonth,
    rows: b.topCategories.map(c => ({ name: c.categoryName, color: c.categoryColor || null, used: c.usedAmount, budget: c.budgetAmount })),
  }
}

export function BudgetCard({ w, hide, className }: { w: DashboardWidgets; hide: boolean; className?: string }) {
  // The choice is remembered on this device, like hiding amounts.
  const [mode, setMode] = useLocalPref('mt:budget-view', 'month')
  const now = today()
  const [y, m] = now.split('-').map(Number) as [number, number]
  const h = halfOf(now).h
  const fortnight = mode === 'fortnight'
  const usage = useBudgets(y, m, h, fortnight)
  const label = fortnight ? `${h === 1 ? '1ª' : '2ª'} quincena` : 'Presupuesto del mes'
  const view = fortnight ? (usage.data ? fortnightView(usage.data, h, now) : null) : monthView(w)
  const loading = fortnight && usage.isPending

  return (
    <Card className={`p-6 ${className ?? ''}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-mute text-[14px] font-semibold">{label}</div>
        <Seg value={fortnight ? 'fortnight' : 'month'} onChange={v => setMode(v as Mode)} options={MODES} />
      </div>
      {loading ? <p className="text-mute text-[14px] mt-4">Cargando…</p> : !view ? (
        <>
          <p className="text-mute text-[14px] mt-3">{fortnight ? 'No hay presupuestos para esta quincena.' : 'Aún no tienes presupuestos para este mes.'}</p>
          <Link href="/planear/presupuestos" className="inline-block mt-3 text-[14px] font-semibold text-brand2 dark:text-lime">Crear presupuestos</Link>
        </>
      ) : <View v={view} hide={hide} fortnight={fortnight} burn={w.cashFlow.dailyBurnRate} />}
    </Card>
  )
}

function View({ v, hide, fortnight, burn }: { v: CardView; hide: boolean; fortnight: boolean; burn: number }) {
  const ratio = v.budgeted > 0 ? v.used / v.budgeted : v.used > 0 ? 2 : 0
  const period = fortnight ? 'la quincena' : 'el mes'
  return (
    <>
      <div className="flex items-end justify-between gap-2 mt-1">
        <div className="flex items-end gap-2">
          <span className={`num text-[32px] font-extrabold tracking-tight ${v.left < 0 ? 'text-neg' : ''}`}>{mask(hide, money(v.left, { whole: true, sign: v.left < 0 }))}</span>
          <span className="text-mute text-[14px] mb-2">{v.left < 0 ? 'excedido' : 'disponibles'}</span>
        </div>
        <Link href="/planear/presupuestos" className="text-[13px] font-semibold text-brand2 dark:text-lime mb-2">Detalle</Link>
      </div>
      <Bar value={ratio} marker={v.time} className="mt-2" tone={ratio > 1 ? 'neg' : ratio > 0.8 ? 'warn' : 'brand'} label={`${Math.round(ratio * 100)}% gastado, ${Math.round(v.time * 100)}% de ${period}`} />
      <div className="text-mute text-[13px] mt-2">de {mask(hide, money(v.budgeted, { whole: true }))} · {v.daysLeft} {v.daysLeft === 1 ? 'día restante' : 'días restantes'}</div>
      <ul className="mt-5 flex flex-col gap-3.5">
        {v.rows.slice(0, 4).map(r => {
          const p = r.budget > 0 ? r.used / r.budget : r.used > 0 ? 2 : 0
          return (
            <li key={r.name} className="flex items-center gap-3">
              <Avatar size={34} name={r.name} color={r.color || undefined} />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2 text-[14px]">
                  <span className="font-semibold truncate">{r.name}</span>
                  <span className={`num font-semibold ${p > 1 ? 'text-neg' : p > 0.8 ? 'text-warn' : 'text-mute'}`}>{mask(hide, money(r.used, { whole: true }))} / {mask(hide, money(r.budget, { whole: true }))}</span>
                </div>
                <Bar value={p} tone={p > 1 ? 'neg' : p > 0.8 ? 'warn' : 'brand'} className="mt-1.5 h-1.5" label={`${r.name} ${Math.round(p * 100)}%`} />
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-5 text-[13px] text-mute">Gasto diario promedio <span className="num font-semibold text-ink">{mask(hide, money(burn))}</span></div>
    </>
  )
}
