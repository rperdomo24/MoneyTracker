'use client'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { Card, Seg } from '@/components/ui'
import { api } from '@/lib/api/client'
import { keys, unwrapAs } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'

type History = { in: number; out: number; count: number; points: { date: string; balance: number }[] }
const RANGES = [['30', '30 d'], ['90', '90 d'], ['180', '6 m']] as const

export const useAccountHistory = (id: number, days: number) =>
  // Under the transactions key, so saving a movement refreshes it.
  useQuery({ queryKey: [...keys.transactions, 'history', id, days], queryFn: () => unwrapAs<History>(api.GET('/api/v1/accounts/{id}/history', { params: { path: { id }, query: { days } } })) })

// Balance at the close of each day. A card shows what was owed.
export function BalanceHistory({ id, credit }: { id: number; credit: boolean }) {
  const [range, setRange] = useState<(typeof RANGES)[number][0]>('90')
  const query = useAccountHistory(id, Number(range))
  const data = (query.data?.points ?? []).map(p => ({ d: p.date, v: credit ? Math.max(0, -p.balance) : p.balance }))
  const label = credit ? 'Deuda en el tiempo' : 'Saldo en el tiempo'
  return (
    <Card className="p-5 flex flex-col min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-mute font-semibold text-[14px]">{label}</h2>
        <Seg value={range} onChange={setRange} options={RANGES} />
      </div>
      {data.length ? (
        <div className="relative flex-1 min-h-[140px] -mx-2 mt-2" role="img" aria-label={`${label}: de ${money(data[0]!.v)} a ${money(data[data.length - 1]!.v)}`}>
          {/* Absolute, so the chart follows the card's height instead of setting it. */}
          <div className="absolute inset-0">
            <ResponsiveContainer width="99%" height="100%">
              <AreaChart data={data} margin={{ top: 6, left: 8, right: 8, bottom: 0 }}>
                <defs><linearGradient id="balanceFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="rgb(var(--brand2))" stopOpacity={0.25} /><stop offset="1" stopColor="rgb(var(--brand2))" stopOpacity={0} /></linearGradient></defs>
                <XAxis dataKey="d" tickFormatter={d => fdate(d)} tickLine={false} axisLine={false} minTickGap={40} tick={{ fontSize: 11, fill: 'rgb(var(--mute))' }} />
                <Tooltip formatter={v => [money(Number(v ?? 0)), credit ? 'Deuda' : 'Saldo']} labelFormatter={d => fdate(String(d), { day: 'numeric', month: 'long' })} contentStyle={{ borderRadius: 14, border: 0, background: 'rgb(var(--card))' }} />
                <Area type="linear" dataKey="v" stroke="rgb(var(--brand2))" strokeWidth={2.5} fill="url(#balanceFill)" dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <p className="flex-1 min-h-[140px] grid place-items-center text-mute text-[14px]" role="status">{query.isPending ? 'Cargando…' : 'Sin historial para mostrar.'}</p>
      )}
    </Card>
  )
}
