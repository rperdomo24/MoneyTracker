'use client'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, Seg } from '@/components/ui'
import { api } from '@/lib/api/client'
import { keys, unwrapAs } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'

type History = { in: number; out: number; count: number; points: { date: string; balance: number }[] }
const RANGES = [['30', '30 días'], ['90', '90 días'], ['180', '6 meses']] as const

// Money in and out of one account and its balance day by day. A card shows what was owed.
export function BalanceHistory({ id, credit }: { id: number; credit: boolean }) {
  const [days, setDays] = useState<(typeof RANGES)[number][0]>('30')
  // Under the transactions key, so saving a movement refreshes it.
  const query = useQuery({ queryKey: [...keys.transactions, 'history', id, days], queryFn: () => unwrapAs<History>(api.GET('/api/v1/accounts/{id}/history', { params: { path: { id }, query: { days: Number(days) } } })) })
  const h = query.data
  if (!h?.points) return null
  const data = h.points.map(p => ({ d: p.date, v: credit ? Math.max(0, -p.balance) : p.balance }))
  const label = credit ? 'Deuda en el tiempo' : 'Saldo en el tiempo'
  const day = (d: string) => fdate(d, { day: 'numeric', month: 'short' })
  return (
    <Card className="p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-[17px]">{label}</h2>
        <Seg value={days} onChange={setDays} options={RANGES} />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {([['Entró', money(h.in), 'text-pos'], ['Salió', money(h.out), ''], ['Movimientos', String(h.count), '']] as const).map(([k, v, cls]) => (
          <div key={k}><dt className="text-mute text-[12px] font-semibold">{k}</dt><dd className={`num text-[17px] font-extrabold ${cls}`}>{v}</dd></div>
        ))}
      </dl>
      <div className="h-40" role="img" aria-label={`${label}: de ${money(data[0]?.v ?? 0)} a ${money(data[data.length - 1]?.v ?? 0)}`}>
        <ResponsiveContainer width="99%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <XAxis dataKey="d" tickFormatter={day} tickLine={false} axisLine={false} minTickGap={40} tick={{ fontSize: 12, fill: 'rgb(var(--mute))' }} />
            <YAxis hide domain={['dataMin', 'dataMax']} />
            <Tooltip formatter={v => [money(Number(v ?? 0)), credit ? 'Deuda' : 'Saldo']} labelFormatter={d => day(String(d))} contentStyle={{ borderRadius: 14, border: 0, background: 'rgb(var(--card))' }} />
            <Area type="stepAfter" dataKey="v" stroke="rgb(var(--brand2))" strokeWidth={2} fill="rgb(var(--brand2))" fillOpacity={0.12} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
