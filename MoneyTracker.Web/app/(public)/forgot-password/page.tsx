'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { useSubmit } from '@/components/auth/use-submit'
import { Btn, Err, Field, Input } from '@/components/ui'
import { authCall } from '@/lib/api/auth-client'

export default function Page() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const { busy, error, run } = useSubmit()

  async function submit(e: FormEvent) {
    e.preventDefault()
    // The API answers the same whether or not the email exists; always continue to the reset step.
    const r = await run(() => authCall('forgot-password', { email }))
    if (r.ok) router.push(`/reset-password?email=${encodeURIComponent(email)}`)
  }

  return (
    <AuthShell title="Recuperar contraseña" subtitle="Te enviaremos un código a tu correo." footer={<Link href="/login" className="font-semibold text-brand2 dark:text-lime">Volver a iniciar sesión</Link>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Correo"><Input name="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Err>{error}</Err>
        <Btn type="submit" v="primary" className="w-full" disabled={busy}>Enviar código</Btn>
      </form>
    </AuthShell>
  )
}
