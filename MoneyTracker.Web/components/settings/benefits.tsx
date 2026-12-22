'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Btn, Card, Confirm, Err, Field, Input, MoneyIn, PctIn, Pill, Select, Sheet, Switch } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createBenefit, deleteBenefit, updateBenefit, useBenefits, type Benefit, type BenefitType } from '@/lib/api/benefits'
import { keys, useAccounts, useCategories } from '@/lib/api/queries'
import { rateFraction, rateLabel, summary, TYPES, validateBenefit, type BenefitErrors } from '@/lib/benefits'
import { parseMoney } from '@/lib/money'
import { parsePct } from '@/lib/pct'

type Open = { item?: Benefit } | null

function BenefitForm({ item, close }: { item?: Benefit; close: () => void }) {
  const qc = useQueryClient()
  const accounts = useAccounts()
  const categories = useCategories()
  const cards = (accounts.data ?? []).filter(a => a.type === 'Credit' && (!a.isHidden || a.id === item?.accountId))
  const cats = (categories.data ?? []).filter(c => !c.isHidden && c.type === 'Expense' && !c.isSystem).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))
  const initial = { accountId: item ? String(item.accountId) : '', name: item?.name ?? '', type: (item?.benefitType ?? 'Cashback') as BenefitType, rate: item ? String(Math.round(item.benefitRate * 10000) / 100) : '', categoryId: item?.categoryId ? String(item.categoryId) : '', pattern: item?.merchantPattern ?? '', cap: item?.maxMonthlyCap ? item.maxMonthlyCap.toFixed(2) : '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [active, setActive] = useState(item?.isActive ?? true)
  const [errors, setErrors] = useState<BenefitErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start) || active !== (item?.isActive ?? true), close)

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: keys.benefits })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }
  function save() {
    const found = validateBenefit(f)
    if (Object.keys(found).length) return setErrors(found)
    const body = { accountId: Number(f.accountId), name: f.name.trim(), categoryId: f.categoryId ? Number(f.categoryId) : null, merchantPattern: f.pattern.trim() || null, benefitType: f.type, benefitRate: rateFraction(parsePct(f.rate)!), maxMonthlyCap: f.cap.trim() ? Number(parseMoney(f.cap)) : null, isActive: active }
    return run(() => (item ? updateBenefit(item.id, body) : createBenefit(body)), item ? 'Beneficio actualizado' : 'Beneficio creado')
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={item ? 'Editar beneficio' : 'Nuevo beneficio'}
      footer={<>{item && <Btn v="danger" disabled={busy} onClick={() => setAsking(true)}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Tarjeta">
          <Select aria-label="Tarjeta" value={f.accountId} onChange={e => set({ accountId: e.target.value })}><option value="">Elige una tarjeta</option>{cards.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>
          <Err>{errors.account}</Err>
        </Field>
        <Field label="Nombre"><Input aria-label="Nombre" value={f.name} maxLength={100} placeholder="Supermercado 5 %" onChange={e => set({ name: e.target.value })} invalid={!!errors.name} /><Err>{errors.name}</Err></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Tipo"><Select aria-label="Tipo" value={f.type} onChange={e => set({ type: e.target.value as BenefitType })}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field label="Porcentaje"><PctIn value={f.rate} onChange={rate => set({ rate })} invalid={!!errors.rate} /><Err>{errors.rate}</Err></Field>
        </div>
        <Field label="Solo en la categoría (opcional)"><Select aria-label="Categoría" value={f.categoryId} onChange={e => set({ categoryId: e.target.value })}><option value="">Todas</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Solo si el comercio contiene (opcional)"><Input aria-label="Comercio" value={f.pattern} maxLength={200} onChange={e => set({ pattern: e.target.value })} /></Field>
        <Field label="Tope mensual (opcional)"><MoneyIn aria-label="Tope mensual" value={f.cap} onChange={cap => set({ cap })} invalid={!!errors.cap} /><Err>{errors.cap}</Err></Field>
        <div className="flex items-center justify-between gap-3 font-semibold">Activo<Switch checked={active} onChange={() => { setActive(!active); setServerError('') }} label="Activo" /></div>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking} onOpenChange={setAsking} title="¿Eliminar este beneficio?" body="Dejará de contar en los reportes y en las recomendaciones de tarjeta." ok="Eliminar" cancel="Cancelar" danger onOk={() => void run(() => deleteBenefit(item!.id), 'Beneficio eliminado')} />
    </Sheet>
  )
}

export function Beneficios() {
  const query = useBenefits()
  const [open, setOpen] = useState<Open>(null)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-mute text-[14px] max-w-xl">Lo que te devuelve cada tarjeta. Los reportes lo usan para estimar tu beneficio del mes.</p>
        <Btn size="sm" v="primary" onClick={() => setOpen({})}><Plus size={15} />Beneficio</Btn>
      </div>
      <Async query={query}>
        {all => (
          <>
            {all.length ? (
              <Card className="p-1.5">
                {[...all].sort((a, b) => a.accountName.localeCompare(b.accountName, 'es') || a.name.localeCompare(b.name, 'es')).map(b => (
                  <button key={b.id} type="button" onClick={() => setOpen({ item: b })} aria-label={`Editar ${b.name}`} className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left hover:bg-soft/60 ${b.isActive ? '' : 'opacity-60'}`}>
                    <div className="flex-1 min-w-0"><div className="font-semibold flex items-center gap-2 flex-wrap"><span className="truncate">{b.name}</span>{!b.isActive && <Pill>Inactivo</Pill>}</div><div className="text-mute text-[13px]">{b.accountName} · {summary(b)}</div></div>
                    <span className="num font-bold">{rateLabel(b.benefitRate)}</span>
                  </button>
                ))}
              </Card>
            ) : <Card className="p-8 text-center text-mute">Aún no hay beneficios. Agrega el reembolso de una tarjeta para ver cuánto ganas.</Card>}
            {open && <BenefitForm key={open.item?.id ?? 'new'} item={open.item} close={() => setOpen(null)} />}
          </>
        )}
      </Async>
    </div>
  )
}
