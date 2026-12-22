'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { Btn, Confirm, Err, Field, Input, Select, Sheet, Switch } from '@/components/ui'
import { deleteImportRule, emailKeys, saveImportRule, type ImportRule } from '@/lib/api/email-import'
import { useAccounts } from '@/lib/api/queries'
import { emptyRule, ruleBody, validateRule, type RuleDraft, type RuleErrors } from '@/lib/email-import'

const draftOf = (r?: ImportRule): RuleDraft => (r
  ? { bank: r.bankLabel, sender: r.senderPattern, include: r.subjectIncludeKeywords ?? '', exclude: r.subjectExcludeKeywords ?? '', accountId: r.defaultAccountId ? String(r.defaultAccountId) : '', active: r.isActive }
  : emptyRule)

export function ImportRuleForm({ rule, close }: { rule?: ImportRule; close: () => void }) {
  const qc = useQueryClient()
  const accounts = (useAccounts().data ?? []).filter(a => !a.isHidden).sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const [start] = useState(() => draftOf(rule))
  const [d, setD] = useState(start)
  const [errors, setErrors] = useState<RuleErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const set = (patch: Partial<RuleDraft>) => { setD(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const [requestClose, discard] = useDirtyClose(JSON.stringify(d) !== JSON.stringify(start), close)

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: emailKeys.rules })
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
    return run(() => saveImportRule(ruleBody(d, rule?.id)), rule ? 'Regla actualizada' : 'Regla creada')
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={rule ? 'Editar remitente' : 'Nuevo remitente'}
      footer={<>{rule && <Btn v="danger" disabled={busy} onClick={() => setAsking(true)}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Banco"><Input aria-label="Banco" autoFocus value={d.bank} maxLength={100} onChange={e => set({ bank: e.target.value })} invalid={!!errors.bank} /><Err>{errors.bank}</Err></Field>
        <Field label="Correo o dominio del remitente"><Input aria-label="Remitente" value={d.sender} maxLength={500} placeholder="avisos@banco.com o banco.com" onChange={e => set({ sender: e.target.value })} invalid={!!errors.sender} /><Err>{errors.sender}</Err></Field>
        <Field label="Palabras que debe tener el asunto (opcional)"><Input aria-label="Palabras a incluir" value={d.include} maxLength={500} onChange={e => set({ include: e.target.value })} invalid={!!errors.include} /><Err>{errors.include}</Err></Field>
        <Field label="Palabras que lo descartan (opcional)"><Input aria-label="Palabras a excluir" value={d.exclude} maxLength={500} onChange={e => set({ exclude: e.target.value })} invalid={!!errors.exclude} /><Err>{errors.exclude}</Err></Field>
        <Field label="Cuenta por defecto (opcional)">
          <Select aria-label="Cuenta por defecto" value={d.accountId} onChange={e => set({ accountId: e.target.value })}>
            <option value="">Ninguna</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Switch checked={d.active} label="Activo" onChange={() => set({ active: !d.active })} />
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking} onOpenChange={setAsking} title="¿Eliminar este remitente?" body="Dejarán de revisarse sus correos." ok="Eliminar" cancel="Cancelar" danger onOk={() => { setAsking(false); void run(() => deleteImportRule(rule!.id), 'Remitente eliminado') }} />
    </Sheet>
  )
}
