'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Pause, Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Avatar, Btn, Card, IconBtn, Pill, Seg } from '@/components/ui'
import { useTxForm } from '@/components/tx/tx-form-context'
import { setRecurringStatus, useRecurring, type Recurring } from '@/lib/api/recurring'
import { CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from '@/lib/api/icons'
import { keys, useCategories } from '@/lib/api/queries'
import type { Category } from '@/lib/api/types'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'
import { filterRecurring, frequencyLabel, isPending, monthlyEstimate, pendingPreset, recurringDay, type RecurringFilter } from '@/lib/recurring'
import { RecurringFormSheet } from './recurring-form'

const FILTERS = [['all', 'Todos'], ['active', 'Activos'], ['count', 'En cuotas'], ['paused', 'Pausados']] as const
type Open = { item?: Recurring } | null

function Row({ r, cat, onOpen, onToggle }: { r: Recurring; cat?: Category; onOpen: () => void; onToggle: () => void }) {
  const { openNew } = useTxForm()
  const pending = isPending(r)
  const register = () => { const p = pendingPreset(r); openNew(p.type, undefined, p) }
  const Icon = (cat?.icon && CATEGORY_ICONS[cat.icon]) || FALLBACK_CATEGORY_ICON
  const income = r.categoryType === 'Income'
  const paused = r.status === 'Paused'
  const day = recurringDay(r.nextDate)
  const detail = [frequencyLabel(r.frequency), r.status === 'Active' && day ? `próximo ${fdate(day, { day: 'numeric', month: 'short', year: 'numeric' })}` : paused ? 'en pausa' : 'terminado', r.totalOccurrences != null ? `cuota ${Math.min(r.occurrencesGenerated, r.totalOccurrences)} de ${r.totalOccurrences}` : ''].filter(Boolean).join(' · ')
  return (
    <div className={`flex flex-wrap sm:flex-nowrap items-center gap-1 pr-2 rounded-2xl hover:bg-soft/60 ${r.status !== 'Active' ? 'opacity-60' : ''}`}>
      <button type="button" onClick={onOpen} aria-label={`Editar ${r.name}`} className="flex-1 min-w-0 flex items-center gap-3 p-3 text-left">
        <Avatar size={44} color={cat?.color || undefined} icon={<Icon size={20} />} name={r.name} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold flex items-center gap-2 flex-wrap truncate">{r.name}{pending && <Pill tone="warn">Pendiente</Pill>}{paused && <Pill>Pausado</Pill>}{r.status === 'Completed' && <Pill>Terminado</Pill>}</div>
          <div className="text-mute text-[13px] truncate">{[r.accountName, r.categoryName].filter(Boolean).join(' · ')}</div>
          <div className="text-mute text-[13px] truncate">{detail}</div>
        </div>
        <span className={`num font-bold ${income ? 'text-pos' : ''}`}>{income ? '+' : '−'}{money(Math.abs(r.amount))}</span>
      </button>
      {pending && <Btn size="sm" v="primary" className="order-last basis-full mx-3 mb-3 sm:order-none sm:basis-auto sm:m-0" onClick={register} aria-label={`Registrar ahora ${r.name}`}>Registrar ahora</Btn>}
      {r.status !== 'Completed' && <IconBtn label={paused ? `Reanudar ${r.name}` : `Pausar ${r.name}`} onClick={onToggle}>{paused ? <Play size={18} /> : <Pause size={18} />}</IconBtn>}
    </div>
  )
}

export function Recurrentes() {
  const qc = useQueryClient()
  const query = useRecurring()
  const cats = useCategories().data
  const [filter, setFilter] = useState<RecurringFilter>('all')
  const [open, setOpen] = useState<Open>(null)

  async function toggle(r: Recurring) {
    const to = r.status === 'Paused' ? 'Active' : 'Paused'
    const refresh = () => qc.invalidateQueries({ queryKey: keys.recurring })
    try {
      await setRecurringStatus(r.id, to)
      await refresh()
      toast.success(`${r.name} ${to === 'Active' ? 'reanudado' : 'pausado'}`, { duration: 8000, action: { label: 'Deshacer', onClick: () => void setRecurringStatus(r.id, r.status).then(refresh).catch(e => toast.error(e.message)) } })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo cambiar el estado.')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Async query={query}>
        {all => {
          const est = monthlyEstimate(all)
          const list = filterRecurring(all, filter)
          return (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Card className="p-4"><div className="text-mute text-[13px] font-semibold">Salen al mes (aprox.)</div><div className="num text-[22px] font-extrabold">−{money(est.out)}</div></Card>
                <Card className="p-4"><div className="text-mute text-[13px] font-semibold">Entran al mes (aprox.)</div><div className="num text-[22px] font-extrabold text-pos">+{money(est.in)}</div></Card>
              </div>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <Seg value={filter} onChange={setFilter} options={FILTERS} />
                <Btn size="sm" v="primary" onClick={() => setOpen({})}><Plus size={15} />Recurrente</Btn>
              </div>
              {list.length
                ? <Card className="p-1.5">{list.map(r => <Row key={r.id} r={r} cat={cats?.find(c => c.id === r.categoryId)} onOpen={() => setOpen({ item: r })} onToggle={() => void toggle(r)} />)}</Card>
                : <Card className="p-8 text-center text-mute">{all.length ? 'No hay recurrentes en esta lista.' : 'Aún no tienes cobros ni ingresos recurrentes. Crea uno para que se registre solo.'}</Card>}
            </>
          )
        }}
      </Async>
      {open && <RecurringFormSheet key={open.item?.id ?? 'new'} item={open.item} close={() => setOpen(null)} />}
    </div>
  )
}
