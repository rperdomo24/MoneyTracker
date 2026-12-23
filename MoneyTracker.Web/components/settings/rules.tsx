'use client'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Play, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Btn, Card, Confirm, IconBtn, Switch } from '@/components/ui'
import { applyAllRules, applyRule, previewRules, reorderRules, setRuleEnabled, useRules, type Rule, type RulePreview } from '@/lib/api/rules'
import { keys, useCategories, useMerchants } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'
import { describeRule, moved } from '@/lib/rules'
import { RuleForm } from './rule-form'

type Open = { rule?: Rule } | null
// Inline elements only: the dialog puts this inside a paragraph.
const sampleOf = (p: RulePreview) => (
  <>
    {p.sample.map(s => <span key={s.transactionId} className="flex justify-between gap-3 text-[13px]"><span className="truncate">{fdate(s.date.slice(0, 10))} · {s.name}</span><span className="num">{money(s.amount)}</span></span>)}
    {p.count > p.sample.length && <span className="block text-[13px]">y {p.count - p.sample.length} más</span>}
    <span className="block mt-3">Cambia categoría, comercio o nombre. No se puede deshacer desde aquí.</span>
  </>
)
const changed = (n: number) => (n === 1 ? '1 movimiento actualizado' : `${n} movimientos actualizados`)

export function Reglas() {
  const qc = useQueryClient()
  const query = useRules()
  const categories = useCategories()
  const merchants = useMerchants()
  const [open, setOpen] = useState<Open>(null)
  // A rule id, or none for all of them, with what applying it would change.
  const [applying, setApplying] = useState<{ id?: number; name?: string; preview: RulePreview } | null>(null)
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

  async function ask(id?: number, name?: string) {
    setBusy(true)
    try {
      const preview = await previewRules(id)
      if (preview.count) setApplying({ id, name, preview })
      else toast.info('No cambiaría ningún movimiento')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo calcular el cambio.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-mute text-[14px] max-w-xl">Se aplican en orden a los movimientos nuevos. Cada movimiento usa solo la primera regla que cumple.</p>
        <div className="flex gap-2">
          <Btn size="sm" disabled={busy} onClick={() => void ask()}><Play size={14} />Aplicar todas</Btn>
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
                  {rules.map((r, position) => (
                    <div key={r.id} className={`flex items-center gap-1 pr-2 rounded-2xl hover:bg-soft/60 ${r.isEnabled ? '' : 'opacity-60'}`}>
                      <div className="flex flex-col">
                        <IconBtn label={`Subir ${r.name}`} disabled={busy || !moved(ids, r.id, -1)} onClick={() => void act(() => reorderRules(moved(ids, r.id, -1)!), () => 'Orden actualizado', 'No se pudo cambiar el orden.')}><ChevronUp size={16} /></IconBtn>
                        <IconBtn label={`Bajar ${r.name}`} disabled={busy || !moved(ids, r.id, 1)} onClick={() => void act(() => reorderRules(moved(ids, r.id, 1)!), () => 'Orden actualizado', 'No se pudo cambiar el orden.')}><ChevronDown size={16} /></IconBtn>
                      </div>
                      <button type="button" onClick={() => setOpen({ rule: r })} aria-label={`Editar ${r.name}`} className="flex-1 min-w-0 p-3 text-left">
                        <div className="font-semibold truncate"><span className="num text-mute mr-1.5">{position + 1}.</span>{r.name}</div>
                        <div className="text-mute text-[13px]">{describeRule(r, names)}</div>
                      </button>
                      <IconBtn label={`Aplicar ${r.name} ahora`} disabled={busy} onClick={() => void ask(r.id, r.name)}><Play size={16} /></IconBtn>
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
      <Confirm open={!!applying} onOpenChange={o => !o && setApplying(null)} ok="Aplicar" cancel="Cancelar"
        title={applying ? `${applying.name ? `“${applying.name}”` : 'Las reglas activas'}: ${applying.preview.count === 1 ? 'cambiará 1 movimiento' : `cambiarán ${applying.preview.count} movimientos`}` : ''}
        body={applying ? sampleOf(applying.preview) : ''}
        onOk={() => { if (!applying) return; const id = applying.id; void act(() => (id ? applyRule(id) : applyAllRules()), n => changed(Number(n)), 'No se pudo aplicar.') }} />
    </div>
  )
}
