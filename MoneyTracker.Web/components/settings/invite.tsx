'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Btn, Card, Err, Field, Input, Pill } from '@/components/ui'
import { api } from '@/lib/api/client'
import { unwrapAs } from '@/lib/api/queries'

// The API only returns the link when the email could not be sent.
type Result = { email: string; emailSent: boolean; inviteUrl: string | null }

type Invited = { email: string; status: string; expiresAtUtc: string; acceptedAtUtc: string | null }
const STATUS: Record<string, string> = { Pending: 'Pendiente', Accepted: 'Aceptada', Expired: 'Vencida' }
const day = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })

export function Invitar() {
  const qc = useQueryClient()
  const invited = useQuery({ queryKey: ['invitations'], queryFn: () => unwrapAs<Invited[]>(api.GET('/api/v1/invitations')), retry: false })
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState('')

  async function invite(to: string) {
    setBusy(true)
    setError('')
    setLink('')
    try {
      const r = await unwrapAs<Result>(api.POST('/api/v1/invitations', {
        body: { email: to, inviteUrlTemplate: `${window.location.origin}/invite/{token}` },
      }))
      if (r.emailSent) {
        toast.success(`Invitación enviada a ${r.email}`)
        setEmail('')
      } else setLink(r.inviteUrl ?? '')
      await qc.invalidateQueries({ queryKey: ['invitations'] })
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : 'No pudimos enviar la invitación. Inténtalo de nuevo en un momento.')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Enlace copiado')
    } catch {
      toast.error('No se pudo copiar. Selecciona el enlace y cópialo.')
    }
  }

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
    <Card className="p-6 flex flex-col gap-5">
      <div><h3 className="font-bold">Invitar a una persona</h3><p className="text-mute text-[14px]">Le llega un enlace por correo para crear su cuenta. Sus datos son independientes de los tuyos.</p></div>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); void invite(email.trim()) }}>
        <Field label="Correo"><Input type="email" required aria-label="Correo" value={email} onChange={e => { setEmail(e.target.value); setError('') }} /></Field>
        <Err>{error}</Err>
        <div><Btn v="primary" type="submit" disabled={busy || !email.trim()}>Enviar invitación</Btn></div>
      </form>
      {link && (
        <div className="flex flex-col gap-3">
          <p className="text-[14px]">No se pudo enviar el correo. Comparte este enlace solo con esa persona:</p>
          <Input aria-label="Enlace de invitación" value={link} readOnly onFocus={e => e.target.select()} />
          <div><Btn onClick={() => void copy()}>Copiar enlace</Btn></div>
        </div>
      )}
    </Card>
    <Card className="p-6 flex flex-col gap-4">
      <h3 className="font-bold">Personas invitadas</h3>
      <Async query={invited}>{list => list.length === 0
        ? <p className="text-mute text-[14px]">Todavía no has invitado a nadie.</p>
        : <ul className="flex flex-col divide-y divide-soft">
          {list.map(i => (
            <li key={i.email} className="py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <p className="font-semibold text-[14px] break-all">{i.email}</p>
                <p className="text-mute text-[13px]">{i.status === 'Accepted' && i.acceptedAtUtc ? `Creó su cuenta el ${day.format(new Date(i.acceptedAtUtc))}` : `${i.status === 'Expired' ? 'Venció' : 'Vence'} el ${day.format(new Date(i.expiresAtUtc))}`}</p>
              </div>
              <Pill>{STATUS[i.status] ?? i.status}</Pill>
              {i.status !== 'Accepted' && <Btn disabled={busy} aria-label={`Reenviar invitación a ${i.email}`} onClick={() => void invite(i.email)}>Reenviar</Btn>}
            </li>
          ))}
        </ul>}
      </Async>
    </Card>
    </div>
  )
}
