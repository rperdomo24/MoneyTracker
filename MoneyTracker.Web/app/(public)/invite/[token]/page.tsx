'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { useSubmit } from '@/components/auth/use-submit'
import { Btn, Err, Field, Input } from '@/components/ui'
import { authCall } from '@/lib/api/auth-client'

export default function Page() {
  const token = String(useParams<{ token: string }>().token)
  const [invite, setInvite] = useState<{ email: string } | 'invalid' | null>(null)
  const [inviteError, setInviteError] = useState('')
  const [f, setF] = useState({ displayName: '', password: '', confirmPassword: '' })
  const [done, setDone] = useState('')
  const { busy, error, run } = useSubmit()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    void authCall<{ email: string }>(`invitations/${encodeURIComponent(token)}`, undefined, 'GET').then(r => {
      if (r.ok) setInvite(r.data)
      else { setInvite('invalid'); setInviteError(r.message) }
    })
  }, [token])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = await run(() => authCall('invite-register', { token, ...f }))
    if (r.ok) setDone(r.message ?? 'Cuenta creada.')
  }

  return (
    <AuthShell title="Aceptar invitación" footer={<Link href="/login" className="font-semibold text-brand2 dark:text-lime">Ir a iniciar sesión</Link>}>
      {invite === null ? <p>Cargando…</p> : invite === 'invalid' ? <p role="alert" className="text-neg font-semibold">{inviteError}</p> : done ? <p role="status" className="font-semibold">{done}</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Correo"><Input value={invite.email} readOnly /></Field>
          <Field label="Nombre"><Input name="displayName" autoComplete="name" required value={f.displayName} onChange={set('displayName')} /></Field>
          <Field label="Contraseña"><Input name="password" type="password" autoComplete="new-password" required value={f.password} onChange={set('password')} /></Field>
          <Field label="Confirmar contraseña"><Input name="confirmPassword" type="password" autoComplete="new-password" required value={f.confirmPassword} onChange={set('confirmPassword')} /></Field>
          <Err>{error}</Err>
          <Btn type="submit" v="primary" className="w-full" disabled={busy}>Crear cuenta</Btn>
        </form>
      )}
    </AuthShell>
  )
}
