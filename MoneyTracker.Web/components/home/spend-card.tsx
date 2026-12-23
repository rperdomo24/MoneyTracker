'use client'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { Bar, Card } from '@/components/ui'
import type { DashboardWidgets } from '@/lib/api/dashboard'
import { money } from '@/lib/money'
import { systemName } from '@/lib/system-names'

const mask = (hide: boolean, v: string) => (hide ? '••••' : v)

// Running total of the month's spending, from the API's per-day series.
export function cumulative(points: DashboardWidgets['spendingTrend']) {
  let total = 0
  return points.map(p => ({ label: p.label, total: (total += p.amount) }))
}

export function SpendCard({ w, hide, className }: { w: DashboardWidgets; hide: boolean; className?: string }) {
  const data = cumulative(w.spendingTrend)
  const top = [...w.categoryBreakdown].sort((a, b) => b.amount - a.amount).slice(0, 5)
  return (
    <Card className={`p-6 ${className ?? ''}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-mute text-[14px] font-semibold">Gastado este mes</div>
          <div className="num text-[32px] font-extrabold tracking-tight">{mask(hide, money(w.cashFlow.totalExpenses))}</div>
        </div>
        <div className="text-right text-[13px]"><div className="text-mute">Ingresos</div><div className="num font-bold text-pos">{mask(hide, money(w.cashFlow.totalIncome, { sign: true }))}</div></div>
      </div>
      {data.length > 1 && !hide && (
        <div className="h-40 mt-4 -mx-2" role="img" aria-label="Gasto acumulado del mes">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 6, right: 8, left: 8, bottom: 0 }}>
              <defs><linearGradient id="spendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="rgb(var(--brand2))" stopOpacity={0.25} /><stop offset="1" stopColor="rgb(var(--brand2))" stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'rgb(var(--mute))' }} minTickGap={32} />
              <Tooltip formatter={v => money(Number(v ?? 0))} contentStyle={{ borderRadius: 14, border: 0, background: 'rgb(var(--card))' }} />
              <Area dataKey="total" stroke="rgb(var(--brand2))" strokeWidth={2.5} fill="url(#spendFill)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {top.length > 0 && (
        <ul className="mt-5 space-y-3">
          {top.map(c => (
            <li key={c.categoryId}>
              <div className="flex justify-between text-[14px]"><span className="font-semibold truncate">{systemName(c.categoryName)}</span><span className="num text-mute">{mask(hide, money(c.amount))} · {Math.round(c.percentage)}%</span></div>
              <Bar value={c.percentage / 100} className="mt-1.5" label={`${systemName(c.categoryName)} ${Math.round(c.percentage)}%`} />
            </li>
          ))}
        </ul>
      )}
      {!top.length && <p className="text-mute text-[14px] mt-4">Aún no hay gastos este mes.</p>}
    </Card>
  )
}
