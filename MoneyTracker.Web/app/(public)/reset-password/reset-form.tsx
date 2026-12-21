'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { useSubmit } from '@/components/auth/use-submit'
import { Btn, Err, Field, Input } from '@/components/ui'
import { authCall } from '@/lib/api/auth-client'

export function ResetForm() {
  const params = useSearchParams()
  const [f, setF] = useState({ email: params.get('email') ?? '', code: params.get('code') ?? '', newPassword: '', confirmPassword: '' })
  const [done, setDone] = useState('')
  const { busy, error, run } = useSubmit()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = await run(() => authCall('reset-password', f))
    if (r.ok) setDone(r.message ?? 'Contraseña actualizada.')
  }

  return (
    <AuthShell title="Nueva contraseña" footer={<Link href="/login" className="font-semibold text-brand2 dark:text-lime">Ir a iniciar sesión</Link>}>
      {done ? <p role="status" className="font-semibold">{done}</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Correo"><Input name="email" type="email" autoComplete="username" required value={f.email} onChange={set('email')} /></Field>
          <Field label="Código"><Input name="code" autoComplete="one-time-code" required value={f.code} onChange={set('code')} /></Field>
          <Field label="Nueva contraseña"><Input name="newPassword" type="password" autoComplete="new-password" required value={f.newPassword} onChange={set('newPassword')} /></Field>
          <Field label="Confirmar contraseña"><Input name="confirmPassword" type="password" autoComplete="new-password" required value={f.confirmPassword} onChange={set('confirmPassword')} /></Field>
          <Err>{error}</Err>
          <Btn type="submit" v="primary" className="w-full" disabled={busy}>Cambiar contraseña</Btn>
        </form>
      )}
    </AuthShell>
  )
}
