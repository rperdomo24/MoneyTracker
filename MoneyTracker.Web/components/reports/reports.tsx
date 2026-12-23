'use client'
import { Check, ChevronLeft, ChevronRight, Download, RefreshCw, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar as RBar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Async, Bar, Btn, Card, IconBtn, Input, Seg } from '@/components/ui'
import { Markdown } from '@/components/ui/markdown'
import { cardSkin } from '@/lib/accounts'
import { useAnalyze, useCachedAnalysis, useReport, type CardRow, type CategoryRow, type Period, type Report } from '@/lib/api/reports'
import { useAccounts, useCategories } from '@/lib/api/queries'
import { useBudgets } from '@/lib/api/budgets'
import { useProfile } from '@/lib/api/use-profile'
import { monthLabel, shiftMonth, stateOf, visibleBudgets } from '@/lib/budgets'
import { addDays, fdate, today } from '@/lib/dates'
import { cx } from '@/lib/cx'
import { money } from '@/lib/money'
import { percent, savingsRate, toCsv, topCategoryByCard } from '@/lib/reports'
import { recommendationText, systemName } from '@/lib/system-names'

const FALLBACK = '#64748b'
const movs = (n: number) => `${n} ${n === 1 ? 'movimiento' : 'movimientos'}`

function CategoryChart({ rows }: { rows: CategoryRow[] }) {
  const data = [...rows].sort((a, b) => Math.abs(b.totalSpent) - Math.abs(a.totalSpent)).map(r => ({ k: systemName(r.categoryName), v: Math.abs(r.totalSpent), c: r.color || FALLBACK }))
  return (
    <div style={{ height: data.length * 44 }} role="img" aria-label={data.map(d => `${d.k}: ${money(d.v)}`).join(', ')}>
      <ResponsiveContainer width="99%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 64 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="k" width={110} tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: 'rgb(var(--ink))' }} />
          <Tooltip formatter={v => money(Number(v ?? 0))} cursor={{ fill: 'rgb(var(--soft))' }} contentStyle={{ borderRadius: 14, border: 0, background: 'rgb(var(--card))' }} />
          <RBar dataKey="v" radius={8} barSize={18} label={{ position: 'right', formatter: (v: unknown) => money(Number(v ?? 0), { whole: true }), fontSize: 12, fill: 'rgb(var(--mute))' }}>
            {data.map(d => <Cell key={d.k} fill={d.c} />)}
          </RBar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function CardList({ cards, report, colors }: { cards: CardRow[]; report: Report; colors: Map<number, string | null> }) {
  const tops = topCategoryByCard(report.transactions)
  return (
    <ul className="flex flex-col gap-4">
      {cards.map(c => {
        const top = tops.get(c.accountName)
        return (
          <li key={c.accountId} className="flex items-center gap-3">
            <div className="w-12 h-8 rounded-lg shrink-0" style={{ background: cardSkin(colors.get(c.accountId)) }} aria-hidden />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[14px] truncate">{c.cardName || c.accountName}</div>
              <div className="text-mute text-[12px] truncate">{c.transactionCount} {c.transactionCount === 1 ? 'compra' : 'compras'}{top ? ` · más en ${top}` : ''}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="num font-bold">{money(Math.abs(c.totalSpent))}</div>
              {c.estimatedBenefit > 0 && <div className="num text-[12px] text-pos font-semibold">+{money(c.estimatedBenefit)} beneficio</div>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// Each analysis costs money: the admin, or whoever the admin switched it on for.
function Analysis({ period, report }: { period: Period; report: Report }) {
  const cached = useCachedAnalysis(period)
  const analyze = useAnalyze(period)
  const text = analyze.data ?? cached.data
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-3">
        <div className="font-bold flex items-center gap-2"><Sparkles size={17} className="text-brand2" />Análisis con IA</div>
        <Btn size="sm" disabled={analyze.isPending} onClick={() => analyze.mutate(report)}>
          {analyze.isPending ? <><RefreshCw size={15} className="animate-spin" />Analizando…</> : text ? 'Volver a analizar' : 'Analizar'}
        </Btn>
      </div>
      {analyze.isError && <p role="alert" className="text-neg text-[13px] font-semibold mb-3">{analyze.error.message}</p>}
      {text ? <Markdown text={text} /> : <p className="text-mute text-[14px]">Un resumen en lenguaje sencillo, en dólares y con tus categorías.</p>}
    </Card>
  )
}

function BudgetStatus({ year, month }: { year: number; month: number }) {
  const data = useBudgets(year, month, 0).data
  const rows = visibleBudgets(Array.isArray(data) ? data : [], 0).filter(r => r.category.type !== 'Income').map(r => ({ r, s: stateOf(r) })).sort((a, b) => b.s.ratio - a.s.ratio)
  if (!rows.length) return null
  return (
    <Card className="p-6">
      <h3 className="font-bold mb-4">Presupuestos</h3>
      <ul className="flex flex-col gap-4">
        {rows.map(({ r, s }) => (
          <li key={r.budget.id}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]"><span className="font-semibold truncate">{systemName(r.category.name ?? '')}</span><span className="num shrink-0">{money(r.used)} <span className="text-mute">de {money(r.budget.amount)}</span></span></div>
            <Bar value={s.ratio} tone={s.tone} className="my-1.5" label={`${r.category.name}: ${s.label}`} />
            <div className="text-mute text-[12px]">{s.label}</div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Content({ period, report: r }: { period: Period; report: Report }) {
  // The admin check keeps the card while the API is still older than the feature.
  const profile = useProfile().data
  const canAnalyze = !!(profile?.canManageFeatures || profile?.features?.includes('ai_analysis'))
  const accounts = useAccounts()
  const colors = useMemo(() => new Map((accounts.data ?? []).map(a => [a.id ?? 0, a.color ?? null] as const)), [accounts.data])
  const s = r.summary
  if (!s.transactionCount) return <Card className="p-8 text-center text-mute">{period.kind === 'month' ? 'No hay movimientos en este mes.' : 'No hay movimientos en este período.'}</Card>
  const rate = savingsRate(s.finalBalance, s.totalIncome)
  const stats = [
    ['Ingresos', `+${money(s.totalIncome)}`, 'text-pos'],
    ['Gastos', `−${money(Math.abs(s.totalExpenses))}`, ''],
    ['Balance', money(s.finalBalance, { sign: true }), s.finalBalance < 0 ? 'text-neg' : ''],
    ['Ahorro', rate === null ? '—' : `${rate}%`, rate !== null && rate < 0 ? 'text-neg' : ''],
    ['Movimientos', String(s.transactionCount), ''],
  ] as const
  // The report only lists cards with purchases; the rest are added with zero.
  const unused: CardRow[] = period.kind !== 'month' ? [] : (accounts.data ?? []).filter(a => a.type === 'Credit' && !a.isHidden && !r.cardSummary.some(c => c.accountId === a.id))
    .map(a => ({ accountId: a.id!, accountName: a.name, cardName: a.cardDisplayName ?? '', bankName: a.bankName ?? null, totalSpent: 0, transactionCount: 0, estimatedBenefit: 0 }))
  const cards = [...r.cardSummary, ...unused]
  const merchants = [...r.merchantSummary].sort((a, b) => Math.abs(b.totalSpent) - Math.abs(a.totalSpent)).slice(0, 5)
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {stats.map(([label, value, cls]) => <Card key={label} className="p-4"><div className="text-mute text-[13px] font-semibold">{label}</div><div className={cx('num text-[20px] font-extrabold', cls)}>{value}</div></Card>)}
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h3 className="font-bold mb-2">Por categoría</h3>
          {r.categorySummary.length ? <CategoryChart rows={r.categorySummary} /> : <p className="text-mute text-[14px]">Sin gastos en el período.</p>}
        </Card>
        {period.kind === 'month' && (
          <Card className="p-6">
            <h3 className="font-bold mb-4">Por tarjeta</h3>
            {cards.length ? <CardList cards={cards} report={r} colors={colors} /> : <p className="text-mute text-[14px]">Sin gastos con tarjeta.</p>}
          </Card>
        )}
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        {period.kind === 'month' && (
          <Card className="p-6">
            <h3 className="font-bold mb-3">Recomendaciones</h3>
            <ul className="flex flex-col gap-3">
              {r.recommendations.map((x, i) => <li key={i} className="flex gap-3 text-[14px]"><span className="w-6 h-6 rounded-full bg-brand2/10 text-brand2 grid place-items-center shrink-0"><Check size={13} /></span>{recommendationText(x.message)}</li>)}
              {!r.recommendations.length && <li className="text-mute text-[14px]">Sin recomendaciones.</li>}
            </ul>
          </Card>
        )}
        {canAnalyze && <Analysis period={period} report={r} />}
        {period.kind === 'month' && <BudgetStatus year={period.year} month={period.month} />}
        {r.transactions.length > 0 && <TxTable txs={r.transactions} />}
      </div>
      {(merchants.length > 0 || r.incomeCategorySummary.length > 0) && (
        <div className="grid lg:grid-cols-2 gap-6">
          {merchants.length > 0 && (
            <Card className="p-6">
              <h3 className="font-bold mb-4">Comercios principales</h3>
              <ul className="flex flex-col gap-4">
                {merchants.map(m => (
                  <li key={m.merchantName} className="flex items-center justify-between gap-3">
                    <div className="min-w-0"><div className="font-semibold truncate">{m.merchantName}</div><div className="text-mute text-[12px] truncate">{[m.topCategory && systemName(m.topCategory), movs(m.transactionCount)].filter(Boolean).join(' · ')}</div></div>
                    <div className="num font-bold">{money(Math.abs(m.totalSpent))}</div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {r.incomeCategorySummary.length > 0 && (
            <Card className="p-6">
              <h3 className="font-bold mb-4">Ingresos por categoría</h3>
              <ul className="flex flex-col gap-3">
                {[...r.incomeCategorySummary].sort((a, b) => Math.abs(b.totalSpent) - Math.abs(a.totalSpent)).map(c => (
                  <li key={c.categoryName} className="flex items-baseline justify-between gap-3 text-[14px]">
                    <span className="font-semibold truncate">{systemName(c.categoryName)}</span>
                    <span className="num font-bold text-pos">{money(Math.abs(c.totalSpent))} <span className="text-mute font-semibold">· {percent(c.totalSpent, s.totalIncome)}</span></span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </>
  )
}

function downloadCsv(r: Report, name: string) {
  const rows: (string | number)[][] = [['Fecha', 'Tipo', 'Comercio', 'Categoría', 'Cuenta', 'Monto']]
  for (const t of r.transactions) rows.push([t.date.slice(0, 10), t.isExpense ? 'Gasto' : 'Ingreso', t.merchant || t.name, t.categoryName, t.accountName, Math.abs(t.amount).toFixed(2)])
  // The BOM makes Excel read the accents.
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

const TX_PAGE = 10
function TxTable({ txs }: { txs: Report['transactions'] }) {
  const [all, setAll] = useState(false)
  return (
    <Card className="p-6">
      <h3 className="font-bold mb-2">Movimientos</h3>
      <ul className="divide-y divide-line">
        {(all ? txs : txs.slice(0, TX_PAGE)).map((t, i) => (
          <li key={i} className="flex items-center gap-3 py-2">
            <div className="flex-1 min-w-0"><div className="font-semibold text-[14px] truncate">{systemName(t.merchant || t.name)}</div><div className="text-mute text-[12px] truncate">{fdate(t.date.slice(0, 10))} · {systemName(t.categoryName)} · {t.accountName}</div></div>
            <span className={cx('num font-semibold text-[14px]', !t.isExpense && 'text-pos')}>{money((t.isExpense ? -1 : 1) * Math.abs(t.amount), { sign: true })}</span>
          </li>
        ))}
      </ul>
      {txs.length > TX_PAGE && <Btn size="sm" v="ghost" className="mt-3" onClick={() => setAll(!all)}>{all ? 'Ver menos' : `Ver los ${txs.length}`}</Btn>}
    </Card>
  )
}

export function Reportes() {
  const now = today()
  const [mode, setMode] = useState<'month' | 'range'>('month')
  const [ym, setYm] = useState(() => ({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) }))
  const [from, setFrom] = useState(() => addDays(now, -60))
  const [to, setTo] = useState(now)
  const [cats, setCats] = useState<string[]>([])
  const categories = useCategories()

  const validRange = !!from && !!to && from <= to
  const period: Period = mode === 'month' ? { kind: 'month', ...ym } : { kind: 'range', from, to, categories: cats }
  const query = useReport(period, mode === 'month' || validRange)
  const names = useMemo(() => [...new Set((categories.data ?? []).filter(c => !c.isHidden && c.name && (!c.isSystem || systemName(c.name) === 'Sin categoría')).map(c => c.name as string))].sort((a, b) => a.localeCompare(b, 'es')), [categories.data])
  const toggle = (n: string) => setCats(c => (c.includes(n) ? c.filter(x => x !== n) : [...c, n]))

  const download = () => {
    if (query.data) downloadCsv(query.data, `movimientos-${mode === 'month' ? `${ym.year}-${String(ym.month).padStart(2, '0')}` : `${from}-a-${to}`}.csv`)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Seg value={mode} onChange={setMode} options={[['month', 'Mensual'], ['range', 'Por rango']]} />
        {mode === 'month' ? (
          <div className="flex items-center gap-1">
            <IconBtn label="Mes anterior" onClick={() => setYm(shiftMonth(ym.year, ym.month, -1))}><ChevronLeft size={18} /></IconBtn>
            <h2 className="font-bold text-[17px] w-40 text-center">{monthLabel(ym.year, ym.month)}</h2>
            <IconBtn label="Mes siguiente" onClick={() => setYm(shiftMonth(ym.year, ym.month, 1))}><ChevronRight size={18} /></IconBtn>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-10 w-auto" aria-label="Desde" />
            <span className="text-mute">a</span>
            <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="h-10 w-auto" aria-label="Hasta" />
          </div>
        )}
        <div className="ml-auto flex items-center gap-3">
          <Btn size="sm" disabled={!query.data?.summary.transactionCount} onClick={download}><Download size={15} />Descargar CSV</Btn>
        </div>
      </div>
      {mode === 'range' && names.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {names.map(n => <button key={n} type="button" onClick={() => toggle(n)} aria-pressed={cats.includes(n)} className={cx('h-8 px-3 rounded-full text-[13px] font-semibold', cats.includes(n) ? 'bg-brand text-white' : 'bg-card shadow-card')}>{systemName(n)}</button>)}
          {cats.length > 0 && <button type="button" onClick={() => setCats([])} className="text-[13px] font-semibold text-brand2 px-2">Todas</button>}
        </div>
      )}
      {mode === 'range' && !validRange ? <Card className="p-8 text-center text-mute">Elige un rango válido: “Desde” no puede ser posterior a “Hasta”.</Card> : <Async query={query}>{r => <Content period={period} report={r} />}</Async>}
    </div>
  )
}
