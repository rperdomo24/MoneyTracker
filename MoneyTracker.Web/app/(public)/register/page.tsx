'use client'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { useSubmit } from '@/components/auth/use-submit'
import { Btn, Err, Field, Input } from '@/components/ui'
import { authCall } from '@/lib/api/auth-client'

export default function Page() {
  const [f, setF] = useState({ displayName: '', email: '', password: '', confirmPassword: '' })
  const [done, setDone] = useState('')
  const { busy, error, run } = useSubmit()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = await run(() => authCall('register', f))
    if (r.ok) setDone(r.message ?? 'Cuenta creada. Revisa tu correo para confirmarla.')
  }

  return (
    <AuthShell title="Crear cuenta" footer={<>¿Ya tienes cuenta? <Link href="/login" className="font-semibold text-brand2 dark:text-lime">Inicia sesión</Link></>}>
      {done ? <p role="status" className="font-semibold">{done}</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nombre"><Input name="displayName" autoComplete="name" required value={f.displayName} onChange={set('displayName')} /></Field>
          <Field label="Correo"><Input name="email" type="email" autoComplete="username" required value={f.email} onChange={set('email')} /></Field>
          <Field label="Contraseña"><Input name="password" type="password" autoComplete="new-password" required value={f.password} onChange={set('password')} /></Field>
          <Field label="Confirmar contraseña"><Input name="confirmPassword" type="password" autoComplete="new-password" required value={f.confirmPassword} onChange={set('confirmPassword')} /></Field>
          <Err>{error}</Err>
          <Btn type="submit" v="primary" className="w-full" disabled={busy}>Crear cuenta</Btn>
        </form>
      )}
    </AuthShell>
  )
}
