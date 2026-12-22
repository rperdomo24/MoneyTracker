'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Mail, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Btn, Card, Confirm, Select, Switch } from '@/components/ui'
import { useTxForm } from '@/components/tx/tx-form-context'
import { authorizationUrl, disconnectGmail, dismissEmail, emailKeys, markEmailImported, reviewSuggestions, setAutoSync, syncNow, useGmailConnection, useImportRules, usePendingEmails, type EmailItem, type GmailConnection, type ImportRule } from '@/lib/api/email-import'
import { keys } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'
import { prefillFromSuggestion } from '@/lib/email-import'
import { ImportRuleForm } from './import-rule-form'

const INTERVALS = [[15, 'Cada 15 minutos'], [30, 'Cada 30 minutos'], [60, 'Cada hora'], [180, 'Cada 3 horas'], [360, 'Cada 6 horas']] as const
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

function Pending({ items }: { items: EmailItem[] }) {
  const qc = useQueryClient()
  const { openNew } = useTxForm()
  const [busy, setBusy] = useState<number | null>(null)
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: emailKeys.pending }), qc.invalidateQueries({ queryKey: keys.notifications })])

  async function dismiss(i: EmailItem) {
    setBusy(i.id)
    try { await dismissEmail(i.id); await refresh() } catch (e) { toast.error(message(e, 'No se pudo descartar.')) } finally { setBusy(null) }
  }
  async function importIt(i: EmailItem) {
    setBusy(i.id)
    try {
      const s = (await reviewSuggestions([i.id]))[0]?.items[0]
      if (!s) { toast.error('No se pudo leer un movimiento en este correo.'); return }
      const p = prefillFromSuggestion(s)
      openNew(p.type, undefined, { prefill: p.prefill, amount: p.prefill.amount, onSaved: () => void markEmailImported(i.id).then(refresh).catch(e => toast.error(message(e, 'No se pudo marcar el correo.'))) })
    } catch (e) {
      toast.error(message(e, 'No se pudo preparar el movimiento.'))
    } finally {
      setBusy(null)
    }
  }

  if (!items.length) return <Card className="p-6 text-center text-mute">No hay correos por revisar.</Card>
  return (
    <Card className="p-1.5">
      <ul>
        {items.map(i => (
          <li key={i.id} className="flex items-center gap-3 p-3">
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate">{i.subject || i.from}</div>
              <div className="text-mute text-[13px] truncate">{[i.provider || i.from, fdate(i.receivedAtUtc.slice(0, 10))].join(' · ')}</div>
            </div>
            {i.amount != null && <span className="num font-bold">{money(Math.abs(i.amount))}</span>}
            <Btn size="sm" disabled={busy === i.id} onClick={() => void dismiss(i)}>Descartar</Btn>
            <Btn size="sm" v="primary" disabled={busy === i.id} onClick={() => void importIt(i)}>Importar</Btn>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Senders() {
  const rules = useImportRules(true)
  const [open, setOpen] = useState<{ rule?: ImportRule } | null>(null)
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-[17px]">Bancos que se revisan</h2>
        <Btn size="sm" onClick={() => setOpen({})}><Plus size={15} />Remitente</Btn>
      </div>
      <Async query={rules}>
        {list => (list.length
          ? <Card className="p-1.5"><ul>{list.map(r => (
              <li key={r.id}><button type="button" onClick={() => setOpen({ rule: r })} aria-label={`Editar ${r.bankLabel}`} className={`w-full text-left p-3 rounded-2xl hover:bg-soft/60 ${r.isActive ? '' : 'opacity-60'}`}>
                <div className="font-semibold">{r.bankLabel}{!r.isActive && <span className="text-mute font-medium"> · inactivo</span>}</div>
                <div className="text-mute text-[13px] truncate">{r.senderPattern}</div>
              </button></li>
            ))}</ul></Card>
          : <Card className="p-6 text-center text-mute">Agrega el correo de tu banco para que se revisen sus avisos.</Card>)}
      </Async>
      {open && <ImportRuleForm key={open.rule?.id ?? 'new'} rule={open.rule} close={() => setOpen(null)} />}
    </>
  )
}

function Connected({ c }: { c: GmailConnection }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(false)
  const pending = usePendingEmails(true)
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: keys.emailImport }), qc.invalidateQueries({ queryKey: keys.notifications })])

  async function run(task: () => Promise<unknown>, done?: (r: unknown) => string, fail = 'No se pudo completar la acción.') {
    setBusy(true)
    try { const r = await task(); await refresh(); if (done) toast.success(done(r)) } catch (e) { toast.error(message(e, fail)) } finally { setBusy(false) }
  }

  return (
    <>
      <Card className="p-5 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-soft grid place-items-center" aria-hidden="true"><Mail size={20} /></span>
          <div className="flex-1 min-w-0">
            <div className="font-bold truncate">{c.email}</div>
            <div className="text-mute text-[13px]">{c.lastSyncAtUtc ? `Última revisión: ${fdate(c.lastSyncAtUtc.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Aún no se ha revisado'}</div>
          </div>
          <Btn size="sm" v="primary" disabled={busy} onClick={() => void run(syncNow, n => `${n as number} ${n === 1 ? 'correo nuevo' : 'correos nuevos'}`, 'No se pudo revisar el correo.')}>Revisar ahora</Btn>
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Switch checked={c.autoSyncEnabled} disabled={busy} label="Revisar automáticamente" onChange={() => void run(() => setAutoSync(!c.autoSyncEnabled, c.syncIntervalMinutes))} />
          <Select aria-label="Frecuencia" className="w-auto" value={c.syncIntervalMinutes} disabled={busy || !c.autoSyncEnabled} onChange={e => void run(() => setAutoSync(c.autoSyncEnabled, Number(e.target.value)))}>
            {INTERVALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </div>
        <div><Btn size="sm" v="danger" disabled={busy} onClick={() => setAsk(true)}>Desconectar</Btn></div>
      </Card>
      <Senders />
      <h2 className="font-bold text-[17px]">Correos por revisar</h2>
      <Async query={pending}>{items => <Pending items={items} />}</Async>
      <Confirm open={ask} onOpenChange={setAsk} title="¿Desconectar Gmail?" body="Dejarás de recibir movimientos desde tu correo. Los que ya importaste se quedan." ok="Desconectar" cancel="Cancelar" danger onOk={() => { setAsk(false); void run(disconnectGmail, () => 'Gmail desconectado') }} />
    </>
  )
}

function Connect() {
  const [busy, setBusy] = useState(false)
  async function go() {
    setBusy(true)
    try { window.location.assign(await authorizationUrl()) } catch (e) { toast.error(message(e, 'No se pudo iniciar la conexión.')); setBusy(false) }
  }
  return (
    <Card className="p-6 flex flex-col gap-3 items-start">
      <span className="w-11 h-11 rounded-2xl bg-soft grid place-items-center" aria-hidden="true"><Mail size={20} /></span>
      <div className="font-bold">Importar movimientos desde Gmail</div>
      <p className="text-mute text-[14px]">Conecta tu correo para encontrar las notificaciones de tus bancos y convertirlas en movimientos. Solo se pide permiso de lectura.</p>
      <Btn v="primary" disabled={busy} onClick={() => void go()}>Conectar Gmail</Btn>
    </Card>
  )
}

export function Integraciones() {
  const conn = useGmailConnection()
  return (
    <div className="flex flex-col gap-5">
      <Async query={conn}>{c => (c ? <Connected c={c} /> : <Connect />)}</Async>
    </div>
  )
}
