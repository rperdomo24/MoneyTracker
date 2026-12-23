'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Card, Confirm, IconBtn, Ring, Sheet } from '@/components/ui'
import { deleteGoal, toggleGoal, type Contribution, type Goal } from '@/lib/api/goals'
import { keys } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { goalCaption, goalDay } from '@/lib/goals'
import { money } from '@/lib/money'

type Props = { goal: Goal; close: () => void; onContribute: (c?: Contribution) => void; onEdit: () => void }

export function GoalDetail({ goal, close, onContribute, onEdit }: Props) {
  const qc = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const refresh = () => qc.invalidateQueries({ queryKey: keys.goals })
  const sorted = [...goal.contributions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)

  async function toggle() {
    setBusy(true)
    try {
      await toggleGoal(goal.id)
      await refresh()
      toast.success(goal.isCompleted ? 'Meta reabierta' : 'Meta completada', { duration: 8000, action: { label: 'Deshacer', onClick: () => void toggleGoal(goal.id).then(refresh).catch(e => toast.error(e.message)) } })
      close()
    } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo actualizar la meta.') } finally { setBusy(false) }
  }
  async function remove() {
    setBusy(true)
    try {
      await deleteGoal(goal.id)
      await refresh()
      toast.success('Meta eliminada')
      close()
    } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo eliminar la meta.') } finally { setBusy(false) }
  }

  const day = goalDay(goal.targetDate)
  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title={goal.name}
      footer={!goal.isCompleted ? <Btn v="primary" className="flex-1 sm:flex-none" onClick={() => onContribute()}><Plus size={16} />Aportar</Btn> : undefined}>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-5">
          <Ring value={goal.progressPercent / 100} size={104} label={`${goal.progressPercent}%`} color={goal.color} />
          <div className="min-w-0">
            <div className="num text-[26px] font-extrabold tracking-tight">{money(goal.currentAmount)}</div>
            <div className="text-mute text-[14px]">de {money(goal.targetAmount)}</div>
            <div className="text-mute text-[13px] mt-1">{goalCaption(goal)}</div>
          </div>
        </div>
        {goal.contributionReminderDay && !goal.isCompleted ? <p className="text-[14px] text-mute -mt-2">Recordatorio el día {goal.contributionReminderDay} de cada mes{goal.contributionReminderAmount ? ` · ${money(goal.contributionReminderAmount)}` : ''}</p> : null}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4"><div className="text-mute text-[12px] font-semibold">Falta</div><div className="num text-[18px] font-extrabold">{money(goal.amountRemaining)}</div></Card>
          <Card className="p-4"><div className="text-mute text-[12px] font-semibold">Fecha límite</div><div className="text-[18px] font-extrabold">{day ? fdate(day, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</div></Card>
        </div>
        {goal.notes && <p className="text-[14px] text-mute">{goal.notes}</p>}
        <section aria-label="Aportes">
          <h3 className="font-bold mb-2">Aportes</h3>
          {sorted.length ? (
            <ul className="bg-card rounded-2xl divide-y divide-line">
              {sorted.map(c => (
                <li key={c.id} className="flex items-center gap-2 pl-4 pr-1 py-1.5">
                  <div className="flex-1 min-w-0"><div className="num font-semibold text-[15px]">{money(c.amount)}</div><div className="text-mute text-[12px] truncate">{fdate(goalDay(c.date), { day: 'numeric', month: 'short', year: 'numeric' })}{c.notes ? ` · ${c.notes}` : ''}</div></div>
                  <IconBtn label={`Editar aporte de ${money(c.amount)}`} onClick={() => onContribute(c)}><Pencil size={16} /></IconBtn>
                </li>
              ))}
            </ul>
          ) : <p className="text-mute text-[14px]">Aún no hay aportes.</p>}
        </section>
        <div className="flex flex-wrap gap-2">
          <Btn size="sm" onClick={onEdit}>Editar meta</Btn>
          <Btn size="sm" disabled={busy} onClick={() => void toggle()}>{goal.isCompleted ? 'Reabrir' : 'Marcar como completada'}</Btn>
          <Btn size="sm" v="danger" disabled={busy} onClick={() => setConfirming(true)}>Eliminar</Btn>
        </div>
      </div>
      <Confirm open={confirming} onOpenChange={setConfirming} title="¿Eliminar esta meta?" body="Dejará de aparecer, junto con sus aportes. No se puede deshacer desde aquí." ok="Eliminar" cancel="Cancelar" danger onOk={() => void remove()} />
    </Sheet>
  )
}
