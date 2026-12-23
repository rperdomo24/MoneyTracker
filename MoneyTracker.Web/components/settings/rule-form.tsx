'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Confirm, Err, Field, IconBtn, Input, Select, Sheet, Switch } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createRule, deleteRule, updateRule, type ActionType, type Rule, type RuleField } from '@/lib/api/rules'
import { keys, useCategories, useMerchants } from '@/lib/api/queries'
import { ACTIONS, defaultOperator, FIELDS, fromRule, operatorsFor, toActions, toConditions, validateRule, type RuleDraft, type RuleErrors } from '@/lib/rules'
import { systemName } from '@/lib/system-names'

const EMPTY: RuleDraft = { name: '', applyToHistorical: true, conditions: [{ field: 'Name', operator: 'Contains', value: '' }], actions: [{ actionType: 'SetCategory', categoryId: '', merchantId: '', text: '' }] }

export function RuleForm({ rule, nextOrder, close }: { rule?: Rule; nextOrder: number; close: () => void }) {
  const qc = useQueryClient()
  const categories = useCategories()
  const merchants = useMerchants()
  const [start] = useState<RuleDraft>(() => (rule ? fromRule(rule) : EMPTY))
  const [d, setD] = useState<RuleDraft>(start)
  const [errors, setErrors] = useState<RuleErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const set = (patch: Partial<RuleDraft>) => { setD(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(d) !== JSON.stringify(start), close)
  // shortcut: one "Sin categoría" (the expense one, unless the rule already uses the other); a condition on it misses uncategorized income.
  const used = new Set([...start.conditions.map(c => c.value), ...start.actions.map(a => a.categoryId)])
  const spare = (c: { id?: number; name?: string | null; type?: string }) => systemName(c.name ?? '') === 'Sin categoría' && c.type === 'Income' && !used.has(String(c.id))
  const cats = (categories.data ?? []).filter(c => !c.isHidden && c.type !== 'Transfer' && (!c.isSystem || systemName(c.name ?? '') === 'Sin categoría') && !spare(c))
    .map(c => ({ ...c, name: systemName(c.name ?? '') })).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const mers = (merchants.data ?? []).filter(m => !m.isHidden).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))
  const setCond = (i: number, patch: Partial<RuleDraft['conditions'][number]>) => set({ conditions: d.conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) })
  const setAct = (i: number, patch: Partial<RuleDraft['actions'][number]>) => set({ actions: d.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)) })

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: keys.rules })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }
  function save() {
    const found = validateRule(d)
    if (Object.keys(found).length) return setErrors(found)
    const body = { name: d.name.trim(), isEnabled: rule?.isEnabled ?? true, applyToHistorical: d.applyToHistorical, applyFromDate: rule?.applyFromDate ?? null, order: rule?.order ?? nextOrder, conditions: toConditions(d.conditions), actions: toActions(d.actions) }
    return run(() => (rule ? updateRule(rule.id, body) : createRule(body)), rule ? 'Regla actualizada' : 'Regla creada')
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={rule ? 'Editar regla' : 'Nueva regla'}
      footer={<>{rule && <Btn v="danger" disabled={busy} onClick={() => setAsking(true)}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Nombre"><Input aria-label="Nombre" autoFocus value={d.name} maxLength={100} onChange={e => set({ name: e.target.value })} invalid={!!errors.name} /><Err>{errors.name}</Err></Field>
        <section aria-label="Condiciones" className="flex flex-col gap-3">
          <h3 className="font-bold">Si el movimiento cumple todo esto</h3>
          {d.conditions.map((c, i) => (
            <div key={i} className="flex flex-col gap-2 p-3 rounded-2xl bg-soft">
              <div className="flex gap-2">
                <Select aria-label={`Campo ${i + 1}`} value={c.field} onChange={e => { const field = e.target.value as RuleField; setCond(i, { field, operator: defaultOperator(field), value: '' }) }}>{FIELDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                <Select aria-label={`Operador ${i + 1}`} value={c.operator} onChange={e => setCond(i, { operator: e.target.value as typeof c.operator })}>{operatorsFor(c.field).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                {d.conditions.length > 1 && <IconBtn label={`Quitar condición ${i + 1}`} onClick={() => set({ conditions: d.conditions.filter((_, j) => j !== i) })}><X size={16} /></IconBtn>}
              </div>
              {c.field === 'Category' ? <Select aria-label={`Valor ${i + 1}`} value={c.value} onChange={e => setCond(i, { value: e.target.value })}><option value="">Elige una categoría</option>{cats.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                : c.field === 'Merchant' ? <Select aria-label={`Valor ${i + 1}`} value={c.value} onChange={e => setCond(i, { value: e.target.value })}><option value="">Elige un comercio</option>{mers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                : <Input aria-label={`Valor ${i + 1}`} inputMode={c.field === 'Amount' ? 'decimal' : undefined} placeholder={c.field === 'Amount' ? 'Los gastos son negativos, ej. -50' : 'Texto'} value={c.value} onChange={e => setCond(i, { value: e.target.value })} />}
            </div>
          ))}
          <Err>{errors.conditions}</Err>
          <div><Btn size="sm" onClick={() => set({ conditions: [...d.conditions, { field: 'Name', operator: 'Contains', value: '' }] })}><Plus size={14} />Condición</Btn></div>
        </section>
        <section aria-label="Acciones" className="flex flex-col gap-3">
          <h3 className="font-bold">Entonces</h3>
          {d.actions.map((a, i) => (
            <div key={i} className="flex flex-col gap-2 p-3 rounded-2xl bg-soft">
              <div className="flex gap-2">
                <Select aria-label={`Acción ${i + 1}`} value={a.actionType} onChange={e => setAct(i, { actionType: e.target.value as ActionType })}>{ACTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
                {d.actions.length > 1 && <IconBtn label={`Quitar acción ${i + 1}`} onClick={() => set({ actions: d.actions.filter((_, j) => j !== i) })}><X size={16} /></IconBtn>}
              </div>
              {a.actionType === 'SetCategory' ? <Select aria-label={`Categoría ${i + 1}`} value={a.categoryId} onChange={e => setAct(i, { categoryId: e.target.value })}><option value="">Elige una categoría</option>{cats.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                : a.actionType === 'SetMerchant' ? <Select aria-label={`Comercio ${i + 1}`} value={a.merchantId} onChange={e => setAct(i, { merchantId: e.target.value })}><option value="">Elige un comercio</option>{mers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                : <Input aria-label={`Nombre nuevo ${i + 1}`} value={a.text} maxLength={100} onChange={e => setAct(i, { text: e.target.value })} />}
            </div>
          ))}
          <Err>{errors.actions}</Err>
          <div><Btn size="sm" onClick={() => set({ actions: [...d.actions, { actionType: 'SetCategory', categoryId: '', merchantId: '', text: '' }] })}><Plus size={14} />Acción</Btn></div>
        </section>
        <div className="flex items-center justify-between gap-3"><span className="font-semibold">Aplicar también a movimientos anteriores</span><Switch checked={d.applyToHistorical} onChange={() => set({ applyToHistorical: !d.applyToHistorical })} label="Aplicar a movimientos anteriores" /></div>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking} onOpenChange={setAsking} title="¿Eliminar esta regla?" body="Dejará de aplicarse. Lo que ya cambió en tus movimientos se queda como está." ok="Eliminar" cancel="Cancelar" danger onOk={() => void run(() => deleteRule(rule!.id), 'Regla eliminada')} />
    </Sheet>
  )
}
