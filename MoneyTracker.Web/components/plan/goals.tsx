'use client'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Async, Btn, Card, Ring, Seg } from '@/components/ui'
import { useGoals, type Contribution, type Goal } from '@/lib/api/goals'
import { filterGoals, goalCaption, type GoalFilter } from '@/lib/goals'
import { money } from '@/lib/money'
import { ContributionForm } from './contribution-form'
import { GoalDetail } from './goal-detail'
import { GoalForm } from './goal-form'

const FILTERS = [['open', 'En curso'], ['closed', 'Completadas'], ['all', 'Todas']] as const
// One panel at a time: opening an edit/contribute form replaces the detail, and closing it brings the detail back.
type View = { kind: 'new' } | { kind: 'detail'; id: number } | { kind: 'edit'; id: number } | { kind: 'contribute'; id: number; contribution?: Contribution; fromDetail: boolean }

export function Metas() {
  const query = useGoals()
  const [filter, setFilter] = useState<GoalFilter>('open')
  const [view, setView] = useState<View | null>(null)
  const find = (all: Goal[], id: number) => all.find(g => g.id === id)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Seg value={filter} onChange={setFilter} options={FILTERS} />
        <Btn size="sm" v="primary" onClick={() => setView({ kind: 'new' })}><Plus size={15} />Meta</Btn>
      </div>
      <Async query={query}>
        {all => {
          const goals = filterGoals(all, filter)
          const current = view && view.kind !== 'new' ? find(all, view.id) : undefined
          return (
            <>
              {goals.length ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {goals.map(g => (
                    <Card key={g.id} className="p-0 hover:ring-2 hover:ring-brand2/20 transition flex flex-col">
                      <button type="button" aria-label={`Ver meta ${g.name}`} onClick={() => setView({ kind: 'detail', id: g.id })} className="text-left p-5 flex-1">
                        <Ring value={g.progressPercent / 100} size={88} label={`${g.progressPercent}%`} color={g.color} />
                        <div className="font-bold text-[17px] mt-4 truncate">{g.name}</div>
                        <div className="num text-[22px] font-extrabold">{money(g.currentAmount)} <span className="text-mute text-[14px] font-semibold">de {money(g.targetAmount, { whole: true })}</span></div>
                        <div className="text-mute text-[13px] mt-1">{goalCaption(g)}</div>
                      </button>
                      {!g.isCompleted && <div className="px-5 pb-5"><Btn size="sm" v="primary" onClick={() => setView({ kind: 'contribute', id: g.id, fromDetail: false })}><Plus size={16} />Aportar</Btn></div>}
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="p-8 text-center text-mute">{filter === 'closed' ? 'Todavía no completas ninguna meta.' : filter === 'open' ? 'No tienes metas en curso. Crea una para empezar a ahorrar.' : 'Aún no tienes metas.'}</Card>
              )}

              {view?.kind === 'new' && <GoalForm close={() => setView(null)} />}
              {view?.kind === 'detail' && current && <GoalDetail goal={current} close={() => setView(null)} onContribute={contribution => setView({ kind: 'contribute', id: current.id, contribution, fromDetail: true })} onEdit={() => setView({ kind: 'edit', id: current.id })} />}
              {view?.kind === 'edit' && current && <GoalForm goal={current} close={() => setView({ kind: 'detail', id: current.id })} />}
              {view?.kind === 'contribute' && current && <ContributionForm goal={current} contribution={view.contribution} close={() => setView(view.fromDetail ? { kind: 'detail', id: current.id } : null)} />}
            </>
          )
        }}
      </Async>
    </div>
  )
}
