'use client'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Btn, Card, Confirm, IconBtn, Switch } from '@/components/ui'
import { applyAllRules, applyRule, reorderRules, setRuleEnabled, useRules, type Rule } from '@/lib/api/rules'
import { keys, useCategories, useMerchants } from '@/lib/api/queries'
import { describeRule, moved } from '@/lib/rules'
import { RuleForm } from './rule-form'

type Open = { rule?: Rule } | null
const changed = (n: number) => (n === 1 ? '1 movimiento actualizado' : `${n} movimientos actualizados`)

export function Reglas() {
  const qc = useQueryClient()
  const query = useRules()
  const categories = useCategories()
  const merchants = useMerchants()
  const [open, setOpen] = useState<Open>(null)
  const [applying, setApplying] = useState<'all' | { id: number; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = () => qc.invalidateQueries({ queryKey: keys.rules })
  const names = { categories: new Map((categories.data ?? []).map(c => [c.id!, c.name ?? ''])), merchants: new Map((merchants.data ?? []).map(m => [m.id!, m.name ?? ''])) }

  async function act(task: () => Promise<unknown>, done: (r: unknown) => string, fail: string) {
    setBusy(true)
    try {
      const r = await task()
      await refresh()
      toast.success(done(r))
      // Applying changes transactions: any list or total built from them is stale now.
      void qc.invalidateQueries({ queryKey: keys.transactions })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : fail)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-mute text-[14px] max-w-xl">Se aplican en orden a los movimientos nuevos. Si dos reglas cambian lo mismo, gana la última.</p>
        <div className="flex gap-2">
          <Btn size="sm" disabled={busy} onClick={() => setApplying('all')}><Play size={14} />Aplicar todas</Btn>
          <Btn size="sm" v="primary" onClick={() => setOpen({})}><Plus size={15} />Regla</Btn>
        </div>
      </div>
      <Async query={query}>
        {all => {
          const rules = [...all].sort((a, b) => a.order - b.order || a.id - b.id)
          const ids = rules.map(r => r.id)
          return (
            <>
              {rules.length ? (
                <Card className="p-1.5">
                  {rules.map(r => (
                    <div key={r.id} className={`flex items-center gap-1 pr-2 rounded-2xl hover:bg-soft/60 ${r.isEnabled ? '' : 'opacity-60'}`}>
                      <div className="flex flex-col">
                        <IconBtn label={`Subir ${r.name}`} disabled={busy || !moved(ids, r.id, -1)} onClick={() => void act(() => reorderRules(moved(ids, r.id, -1)!), () => 'Orden actualizado', 'No se pudo cambiar el orden.')}><ChevronUp size={16} /></IconBtn>
                        <IconBtn label={`Bajar ${r.name}`} disabled={busy || !moved(ids, r.id, 1)} onClick={() => void act(() => reorderRules(moved(ids, r.id, 1)!), () => 'Orden actualizado', 'No se pudo cambiar el orden.')}><ChevronDown size={16} /></IconBtn>
                      </div>
                      <button type="button" onClick={() => setOpen({ rule: r })} aria-label={`Editar ${r.name}`} className="flex-1 min-w-0 p-3 text-left">
                        <div className="font-semibold truncate">{r.name}</div>
                        <div className="text-mute text-[13px]">{describeRule(r, names)}</div>
                      </button>
                      <IconBtn label={`Aplicar ${r.name} ahora`} disabled={busy} onClick={() => setApplying({ id: r.id, name: r.name })}><Play size={16} /></IconBtn>
                      <Switch checked={r.isEnabled} onChange={() => void act(() => setRuleEnabled(r.id, !r.isEnabled), () => (r.isEnabled ? 'Regla desactivada' : 'Regla activada'), 'No se pudo cambiar la regla.')} label={`Activar ${r.name}`} />
                    </div>
                  ))}
                </Card>
              ) : <Card className="p-8 text-center text-mute">Aún no tienes reglas. Crea una para categorizar tus movimientos sola.</Card>}
              {open && <RuleForm key={open.rule?.id ?? 'new'} rule={open.rule} nextOrder={rules.length} close={() => setOpen(null)} />}
            </>
          )
        }}
      </Async>
      <Confirm open={typeof applying === 'object' && applying !== null} onOpenChange={o => !o && setApplying(null)} title={`¿Aplicar “${typeof applying === 'object' && applying ? applying.name : ''}” ahora?`} body="Cambia categoría, comercio o nombre de tus movimientos existentes que cumplan la regla. No se puede deshacer desde aquí." ok="Aplicar" cancel="Cancelar" onOk={() => { if (typeof applying === 'object' && applying) void act(() => applyRule(applying.id), n => changed(Number(n)), 'No se pudo aplicar la regla.') }} />
      <Confirm open={applying === 'all'} onOpenChange={o => !o && setApplying(null)} title="¿Aplicar todas las reglas activas?" body="Cambia categoría, comercio o nombre de tus movimientos existentes. No se puede deshacer desde aquí." ok="Aplicar" cancel="Cancelar" onOk={() => void act(() => applyAllRules(), n => changed(Number(n)), 'No se pudieron aplicar las reglas.')} />
    </div>
  )
}
