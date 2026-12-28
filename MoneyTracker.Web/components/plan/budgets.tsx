'use client'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Avatar, Bar, Btn, Card, Confirm, IconBtn, Pill, Ring, Seg } from '@/components/ui'
import { copyBudgets, deleteBudget, getBudgets, useBudgets, type BudgetUsage } from '@/lib/api/budgets'
import { useMonthlyReport } from '@/lib/api/reports'
import { CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from '@/lib/api/icons'
import { keys } from '@/lib/api/queries'
import { monthLabel, perDay, periodRange, shiftMonth, stateOf, summarize, timeElapsed, unbudgeted, visibleBudgets, type Half } from '@/lib/budgets'
import { useNearLimit } from '@/lib/api/use-profile'
import { today } from '@/lib/dates'
import { money } from '@/lib/money'
import { BudgetForm } from './budget-form'
import { BudgetProposalSheet } from './budget-proposal'

const VIEWS = [['month', 'Mes'], ['fortnight', 'Quincena']] as const
const HALVES = [['1', '1ª quincena'], ['2', '2ª quincena']] as const
const PAYCHECK_CHIP = { FirstOnly: '1ª quincena', SecondOnly: '2ª quincena' } as const

type FormState = { editing?: BudgetUsage } | null

function BudgetCard({ r, elapsed, daily, onOpen }: { r: BudgetUsage; elapsed: number; daily: number | null; onOpen: () => void }) {
  const st = stateOf(r, useNearLimit())
  const income = r.category.type === 'Income'
  const Icon = (r.category.icon && CATEGORY_ICONS[r.category.icon]) || FALLBACK_CATEGORY_ICON
  const diff = Math.abs(r.budget.amount - r.used)
  const note = income
    ? st.ratio >= 1 ? `Superado por ${money(r.used - r.budget.amount)}` : `Faltan ${money(diff)}`
    : st.label === 'Al límite' ? 'Sin margen' : st.ratio >= 1 ? `Excedido por ${money(r.used - r.budget.amount)}` : `Quedan ${money(diff)}`
  const pct = Math.round(st.ratio * 100)
  return (
    <Card className="p-0 hover:ring-2 hover:ring-brand2/20 transition">
      <button type="button" onClick={onOpen} aria-label={`Editar presupuesto de ${r.category.name}`} className="w-full text-left p-5">
        <div className="flex items-center gap-3">
          <Avatar size={40} color={r.category.color || undefined} icon={<Icon size={18} />} />
          <div className="flex-1 min-w-0">
            <div className="font-bold truncate">{r.category.name}</div>
            <div className="text-mute text-[13px] num">{money(r.used)} de {money(r.budget.amount)}</div>
          </div>
          <Pill tone={st.tone === 'brand' ? 'soft' : st.tone}>{st.label}</Pill>
        </div>
        {!income && daily !== null && <div className="mt-3"><Pill>{money(daily)} por día</Pill></div>}
        <Bar value={st.ratio} marker={elapsed} tone={st.tone} className="mt-4" label={`${pct}% ${income ? 'recibido' : 'gastado'}, ${Math.round(elapsed * 100)}% del período`} />
        <div className="flex justify-between mt-2 text-[13px] text-mute num"><span>{pct}%</span><span>{note}</span></div>
        {(r.halved || r.budget.paycheckPeriod !== 'Both' || r.budget.includeChildren || r.budget.rolloverEnabled) && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {r.budget.paycheckPeriod !== 'Both' && <Pill>{PAYCHECK_CHIP[r.budget.paycheckPeriod]}</Pill>}
            {r.halved && <Pill>½ del mensual</Pill>}
            {r.budget.includeChildren && <Pill>Con subcategorías</Pill>}
            {r.budget.rolloverEnabled && <Pill>Arrastra el saldo</Pill>}
          </div>
        )}
      </button>
    </Card>
  )
}

export function Presupuestos() {
  const qc = useQueryClient()
  const now = today()
  const [ym, setYm] = useState(() => ({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) }))
  const [half, setHalf] = useState<Half>(0)
  const currentHalf: Half = Number(now.slice(8, 10)) <= 15 ? 1 : 2
  const [form, setForm] = useState<FormState>(null)
  const [copying, setCopying] = useState(false)
  const [proposing, setProposing] = useState(false)
  // Categories the copy would add, asked before confirming.
  const [pending, setPending] = useState<{ from: typeof ym; to: typeof ym; categories: number[] } | null>(null)
  const query = useBudgets(ym.year, ym.month, half)
  // The form needs every category (also those without a budget), whatever the fortnight filter shows.
  const allMonth = useBudgets(ym.year, ym.month, 0)
  const report = useMonthlyReport(ym.year, ym.month)
  const missing = half === 0 && allMonth.data && report.data ? unbudgeted(report.data.categorySummary, allMonth.data).slice(0, 5) : []
  const elapsed = timeElapsed(periodRange(ym.year, ym.month, half), now)
  const go = (delta: number) => setYm(m => shiftMonth(m.year, m.month, delta))

  async function askCopy() {
    setCopying(true)
    try {
      const to = shiftMonth(ym.year, ym.month, 1)
      const [from, there] = await Promise.all([getBudgets(ym.year, ym.month), getBudgets(to.year, to.month)])
      const taken = new Set(there.filter(r => r.budget.id > 0).map(r => r.budget.categoryId))
      const categories = from.filter(r => r.budget.id > 0 && !taken.has(r.budget.categoryId)).map(r => r.budget.categoryId)
      if (categories.length) setPending({ from: ym, to, categories })
      else toast.info('El mes siguiente ya tiene esos presupuestos')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo copiar.')
    } finally {
      setCopying(false)
    }
  }

  async function undo(to: typeof ym, categories: number[]) {
    try {
      const rows = await getBudgets(to.year, to.month)
      await Promise.all(rows.filter(r => r.budget.id > 0 && categories.includes(r.budget.categoryId)).map(r => deleteBudget(r.budget.id)))
      toast.success('Copia deshecha')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo deshacer.')
    } finally {
      await qc.invalidateQueries({ queryKey: keys.budgets })
    }
  }

  async function copy({ from, to, categories }: NonNullable<typeof pending>) {
    setCopying(true)
    try {
      const n = await copyBudgets(from, to)
      await qc.invalidateQueries({ queryKey: keys.budgets })
      toast.success(`${n} ${n === 1 ? 'presupuesto copiado' : 'presupuestos copiados'}`, { duration: 10_000, action: { label: 'Deshacer', onClick: () => void undo(to, categories) } })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo copiar.')
    } finally {
      setCopying(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex flex-wrap gap-2">
          <Seg value={half ? 'fortnight' : 'month'} onChange={v => setHalf(v === 'month' ? 0 : currentHalf)} options={VIEWS} />
          {half !== 0 && <Seg value={String(half) as '1' | '2'} onChange={v => setHalf(Number(v) as Half)} options={HALVES} />}
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn size="sm" onClick={() => setProposing(true)}>Proponer presupuesto</Btn>
          <Btn size="sm" disabled={copying} onClick={() => void askCopy()}>Copiar al mes siguiente</Btn>
          <Btn size="sm" v="primary" disabled={!allMonth.data} onClick={() => setForm({})}><Plus size={15} />Presupuesto</Btn>
        </div>
      </div>
      <div className="flex items-center justify-center gap-2">
        <IconBtn label="Mes anterior" onClick={() => go(-1)}><ChevronLeft size={20} /></IconBtn>
        <h2 className="font-bold min-w-40 text-center" aria-live="polite">{monthLabel(ym.year, ym.month)}</h2>
        <IconBtn label="Mes siguiente" onClick={() => go(1)}><ChevronRight size={20} /></IconBtn>
      </div>

      <Async query={query}>
        {all => {
          const rows = visibleBudgets(all, half)
          if (!rows.length) {
            return (
              <Card className="p-8 text-center">
                <p className="text-mute">{half === 0 ? 'Aún no hay presupuestos este mes.' : 'No hay presupuestos para esta quincena.'}</p>
                <Btn v="primary" className="mt-4" disabled={!allMonth.data} onClick={() => setForm({})}><Plus size={16} />Crear presupuesto</Btn>
              </Card>
            )
          }
          const sum = summarize(rows)
          const pace = perDay(sum.remaining, periodRange(ym.year, ym.month, half), now)
          return (
            <>
              <Card className="p-6 grid sm:grid-cols-[auto_1fr] gap-6 items-center">
                <Ring value={sum.ratio} size={132} label={`${Math.round(sum.ratio * 100)}%`} sub="gastado" />
                <div>
                  <div className="text-mute font-semibold text-[14px]">{sum.remaining >= 0 ? 'Te quedan' : 'Te pasaste por'}</div>
                  <div className="num text-[34px] font-extrabold tracking-tight">{money(Math.abs(sum.remaining))}</div>
                  <div className="text-mute text-[14px]">de {money(sum.budgeted)} · {Math.round(elapsed * 100)}% del período{pace !== null && <> · <span className="num">{money(pace)}</span> por día</>}</div>
                </div>
              </Card>
              <div className="grid sm:grid-cols-2 gap-4">
                {rows.map(r => <BudgetCard key={r.budget.id} r={r} elapsed={elapsed} daily={perDay(r.budget.amount - r.used, periodRange(ym.year, ym.month, half), now)} onOpen={() => setForm({ editing: allMonth.data?.find(x => x.budget.id === r.budget.id) ?? r })} />)}
              </div>
            </>
          )
        }}
      </Async>

      {proposing && <BudgetProposalSheet close={() => setProposing(false)} />}

      {missing.length > 0 && (
        <Card className="p-5">
          <h3 className="font-bold">Con gasto y sin presupuesto</h3>
          <ul className="mt-3 flex flex-col gap-2">
            {missing.map(m => <li key={m.categoryName} className="flex justify-between text-[14px]"><span className="font-semibold truncate">{m.categoryName}</span><span className="num text-mute">{money(Math.abs(m.totalSpent))}</span></li>)}
          </ul>
        </Card>
      )}

      <Confirm open={!!pending} onOpenChange={o => !o && setPending(null)} ok="Copiar" cancel="Cancelar"
        title={pending ? `Copiar ${pending.categories.length} ${pending.categories.length === 1 ? 'presupuesto' : 'presupuestos'} a ${monthLabel(pending.to.year, pending.to.month).toLowerCase().replace(' de ', ' ')}` : ''}
        body="Los presupuestos que ese mes ya tiene no se cambian." onOk={() => { if (pending) void copy(pending) }} />
      {form && allMonth.data && <BudgetForm key={form.editing?.budget.id ?? 'new'} year={ym.year} month={ym.month} rows={allMonth.data} editing={form.editing} close={() => setForm(null)} />}
    </div>
  )
}
