'use client'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { useState } from 'react'
import { Async, Bar, Btn, Card, IconBtn } from '@/components/ui'
import { useMonthlyReport, type CategoryRow, type MonthlyReport } from '@/lib/api/reports'
import { monthLabel, shiftMonth } from '@/lib/budgets'
import { today } from '@/lib/dates'
import { money } from '@/lib/money'
import { percent, savingsRate, share, toCsv } from '@/lib/reports'

function CategoryList({ rows, total, tone }: { rows: CategoryRow[]; total: number; tone: 'brand' | 'pos' }) {
  const sorted = [...rows].sort((a, b) => Math.abs(b.totalSpent) - Math.abs(a.totalSpent))
  return (
    <ul className="flex flex-col gap-4">
      {sorted.map(r => (
        <li key={r.categoryName}>
          <div className="flex items-baseline justify-between gap-3 text-[14px]">
            <span className="font-semibold truncate">{r.categoryName}</span>
            <span className="num font-bold">{money(Math.abs(r.totalSpent))} <span className="text-mute font-semibold">· {percent(r.totalSpent, total)}</span></span>
          </div>
          <Bar value={share(r.totalSpent, total)} tone={tone} color={r.color} className="mt-1.5" label={`${r.categoryName}: ${percent(r.totalSpent, total)}`} />
          <div className="text-mute text-[12px] mt-1">{r.transactionCount} {r.transactionCount === 1 ? 'movimiento' : 'movimientos'}</div>
        </li>
      ))}
    </ul>
  )
}

function downloadCsv(r: MonthlyReport) {
  const rows: (string | number)[][] = [['Tipo', 'Categoría', 'Total', 'Movimientos']]
  for (const c of r.categorySummary) rows.push(['Gasto', c.categoryName, Math.abs(c.totalSpent).toFixed(2), c.transactionCount])
  for (const c of r.incomeCategorySummary) rows.push(['Ingreso', c.categoryName, Math.abs(c.totalSpent).toFixed(2), c.transactionCount])
  const url = URL.createObjectURL(new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `reporte-${r.year}-${String(r.month).padStart(2, '0')}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

export function Reportes() {
  const now = today()
  const [ym, setYm] = useState(() => ({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) }))
  const query = useMonthlyReport(ym.year, ym.month)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-1">
        <IconBtn label="Mes anterior" onClick={() => setYm(shiftMonth(ym.year, ym.month, -1))}><ChevronLeft size={18} /></IconBtn>
        <h2 className="font-bold text-[17px] min-w-[150px] text-center">{monthLabel(ym.year, ym.month)}</h2>
        <IconBtn label="Mes siguiente" onClick={() => setYm(shiftMonth(ym.year, ym.month, 1))}><ChevronRight size={18} /></IconBtn>
        {query.data?.summary.transactionCount ? <Btn size="sm" className="ml-auto" onClick={() => downloadCsv(query.data)}><Download size={15} />CSV</Btn> : null}
      </div>
      <Async query={query}>
        {r => {
          const s = r.summary
          if (!s.transactionCount) return <Card className="p-8 text-center text-mute">No hay movimientos en este mes.</Card>
          const stats = [
            ['Ingresos', `+${money(s.totalIncome)}`, 'text-pos'],
            ['Gastos', `−${money(Math.abs(s.totalExpenses))}`, ''],
            ['Balance', money(s.finalBalance, { sign: true }), s.finalBalance < 0 ? 'text-neg' : ''],
            ['Movimientos', String(s.transactionCount), ''],
            ...(savingsRate(s.finalBalance, s.totalIncome) === null ? [] : [['Ahorro', `${savingsRate(s.finalBalance, s.totalIncome)}%`, (s.finalBalance < 0 ? 'text-neg' : 'text-pos')] as const]),
          ] as const
          const cards = r.cardSummary.filter(c => c.transactionCount > 0)
          const merchants = [...r.merchantSummary].sort((a, b) => Math.abs(b.totalSpent) - Math.abs(a.totalSpent)).slice(0, 5)
          return (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {stats.map(([label, value, cls]) => <Card key={label} className="p-4"><div className="text-mute text-[13px] font-semibold">{label}</div><div className={`num text-[22px] font-extrabold ${cls}`}>{value}</div></Card>)}
              </div>
              <div className="grid lg:grid-cols-5 gap-6 items-start">
                <Card className="p-6 lg:col-span-3">
                  <h3 className="font-bold mb-4">Gastos por categoría</h3>
                  {r.categorySummary.length ? <CategoryList rows={r.categorySummary} total={s.totalExpenses} tone="brand" /> : <p className="text-mute text-[14px]">Sin gastos este mes.</p>}
                </Card>
                <div className="lg:col-span-2 flex flex-col gap-6">
                  <Card className="p-6">
                    <h3 className="font-bold mb-4">Por tarjeta</h3>
                    {cards.length ? (
                      <ul className="flex flex-col gap-4">
                        {cards.map(c => (
                          <li key={c.accountId} className="flex items-center justify-between gap-3">
                            <div className="min-w-0"><div className="font-semibold truncate">{c.cardName || c.accountName}</div><div className="text-mute text-[12px] truncate">{[c.bankName, `${c.transactionCount} ${c.transactionCount === 1 ? 'movimiento' : 'movimientos'}`].filter(Boolean).join(' · ')}</div></div>
                            <div className="text-right"><div className="num font-bold">{money(Math.abs(c.totalSpent))}</div>{c.estimatedBenefit > 0 && <div className="text-pos text-[12px] num">≈ {money(c.estimatedBenefit)} de beneficio</div>}</div>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="text-mute text-[14px]">Sin gastos con tarjeta.</p>}
                  </Card>
                  {merchants.length > 0 && (
                    <Card className="p-6">
                      <h3 className="font-bold mb-4">Comercios principales</h3>
                      <ul className="flex flex-col gap-4">
                        {merchants.map(m => (
                          <li key={m.merchantName} className="flex items-center justify-between gap-3">
                            <div className="min-w-0"><div className="font-semibold truncate">{m.merchantName}</div><div className="text-mute text-[12px] truncate">{[m.topCategory, `${m.transactionCount} ${m.transactionCount === 1 ? 'movimiento' : 'movimientos'}`].filter(Boolean).join(' · ')}</div></div>
                            <div className="num font-bold">{money(Math.abs(m.totalSpent))}</div>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  )}
                </div>
              </div>
              {r.incomeCategorySummary.length > 0 && (
                <Card className="p-6">
                  <h3 className="font-bold mb-4">Ingresos por categoría</h3>
                  <CategoryList rows={r.incomeCategorySummary} total={s.totalIncome} tone="pos" />
                </Card>
              )}
            </>
          )
        }}
      </Async>
    </div>
  )
}
