'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Mail, RefreshCw, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Card, IconBtn } from '@/components/ui'
import { dismissEmail, emailKeys, markEmailImported, reviewSuggestions, syncNow, useGmailConnection, usePendingEmails, type EmailItem } from '@/lib/api/email-import'
import { keys } from '@/lib/api/queries'
import { useHasFeature } from '@/lib/api/use-profile'
import { fdate } from '@/lib/dates'
import { prefillFromSuggestion } from '@/lib/email-import'
import { money } from '@/lib/money'
import { EmailDetail } from './email-detail'
import { useTxForm } from './tx-form-context'

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

// Fetches new bank emails right away, without going to Integraciones.
function SyncButton() {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  async function sync() {
    setBusy(true)
    try {
      const n = await syncNow()
      await Promise.all([qc.invalidateQueries({ queryKey: keys.emailImport }), qc.invalidateQueries({ queryKey: keys.notifications })])
      toast.success(`${n} ${n === 1 ? 'correo nuevo' : 'correos nuevos'}`)
    } catch (e) {
      toast.error(message(e, 'No se pudo revisar el correo.'))
    } finally {
      setBusy(false)
    }
  }
  return <Btn size="sm" disabled={busy} onClick={() => void sync()} className="shrink-0"><RefreshCw size={15} className={busy ? 'animate-spin' : ''} aria-hidden="true" />Revisar ahora</Btn>
}

function Tray({ items }: { items: EmailItem[] }) {
  const qc = useQueryClient()
  const { openNew } = useTxForm()
  const [busy, setBusy] = useState<number | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: emailKeys.pending }), qc.invalidateQueries({ queryKey: keys.notifications })])

  async function dismiss(i: EmailItem) {
    setBusy(i.id)
    try { await dismissEmail(i.id); await refresh(); toast('Descartado') } catch (e) { toast.error(message(e, 'No se pudo descartar.')) } finally { setBusy(null) }
  }
  // The form opens already filled in; the email counts as imported once the movement is saved.
  async function importIt(i: EmailItem) {
    setBusy(i.id)
    try {
      const s = (await reviewSuggestions([i.id]))[0]?.items[0]
      if (!s) { toast.error('No se pudo leer un movimiento en este correo.'); return }
      const p = prefillFromSuggestion(s)
      openNew(p.type, undefined, { prefill: p.prefill, amount: p.prefill.amount, askAccount: true, onSaved: () => void markEmailImported(i.id).then(refresh).catch(e => toast.error(message(e, 'No se pudo marcar el correo.'))) })
    } catch (e) {
      toast.error(message(e, 'No se pudo preparar el movimiento.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="p-5 border-2 border-lime/60">
      <div className="flex items-center gap-3 mb-3">
        <span className="w-10 h-10 rounded-2xl bg-lime/30 text-brand grid place-items-center dark:text-lime" aria-hidden="true"><Mail size={19} /></span>
        <div className="flex-1 min-w-0"><div className="font-bold leading-tight">{items.length} {items.length === 1 ? 'correo por revisar' : 'correos por revisar'}</div><div className="text-mute text-[13px]">Revisa y guarda</div></div>
        <SyncButton />
      </div>
      <ul className="flex flex-col gap-2">
        {items.map(i => (
          <li key={i.id} className="p-3 rounded-2xl bg-soft/60">
            <div className="flex items-center gap-3">
            <button type="button" className="flex-1 min-w-0 text-left" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>
              <div className="flex items-baseline justify-between gap-2"><span className="font-semibold text-[14px] truncate">{i.subject || i.from}</span>{i.amount != null && <span className="num font-bold shrink-0">−{money(Math.abs(i.amount))}</span>}</div>
              <div className="text-mute text-[12px] truncate">{[i.provider || i.from, fdate(i.receivedAtUtc.slice(0, 10))].join(' · ')} · {open === i.id ? 'Ocultar' : 'Ver detalle'}</div>
            </button>
            <IconBtn label="Descartar" disabled={busy === i.id} onClick={() => void dismiss(i)}><X size={17} className="text-mute" /></IconBtn>
            <IconBtn label="Importar" disabled={busy === i.id} onClick={() => void importIt(i)} className="bg-brand text-white hover:bg-brand2"><Check size={18} /></IconBtn>
            </div>
            {open === i.id && <EmailDetail email={i} />}
          </li>
        ))}
      </ul>
    </Card>
  )
}

// The bank emails waiting for review (Inicio and Movimientos). Nothing while loading or on error.
// `invite` also offers to connect Gmail when there is no connection.
export function ImportTray({ invite = false }: { invite?: boolean }) {
  return useHasFeature('email_import') ? <EnabledTray invite={invite} /> : null
}

function EnabledTray({ invite }: { invite: boolean }) {
  const conn = useGmailConnection()
  const connected = !!conn.data?.email
  const pending = usePendingEmails(connected)
  if (conn.isPending || conn.isError) return null
  if (!connected) {
    return !invite ? null : (
      <Card className="p-4 flex items-center gap-3">
        <span className="w-10 h-10 rounded-2xl bg-brand2/12 text-brand2 grid place-items-center" aria-hidden="true"><Mail size={19} /></span>
        <div className="flex-1"><div className="font-semibold">Importa tus compras automáticamente</div><div className="text-mute text-[13px]">Conecta tu cuenta de Google para leer los correos del banco</div></div>
        <Link href="/configuracion/integraciones"><Btn size="sm" v="primary">Conectar</Btn></Link>
      </Card>
    )
  }
  if (!Array.isArray(pending.data)) return null
  if (pending.data.length) return <Tray items={pending.data} />
  const last = conn.data?.lastSyncAtUtc
  return (
    <Card className="p-3 pl-4 flex items-center gap-3">
      <Mail size={19} className="text-mute shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0"><div className="font-semibold text-[14px]">Sin correos pendientes</div><div className="text-mute text-[12px] truncate">{last ? `Última revisión: ${fdate(last.slice(0, 10))}` : 'Aún no se ha revisado'}</div></div>
      <SyncButton />
    </Card>
  )
}
