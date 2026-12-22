'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { useSubmit } from '@/components/auth/use-submit'
import { Btn, Err, Field, Input } from '@/components/ui'
import { authCall } from '@/lib/api/auth-client'
import { safeNext } from '@/lib/api/errors'

export function LoginForm() {
  const next = safeNext(useSearchParams().get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState('')
  const [info, setInfo] = useState('')
  const { busy, error, run } = useSubmit()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setInfo('')
    if (!challenge) {
      const r = await run(() => authCall<{ otpRequired?: boolean; challengeToken?: string }>('login', { email, password }))
      if (!r.ok) return
      // Two-step verification off in the profile: the session is already set, so go straight in.
      if (r.data.otpRequired === false) window.location.assign(next)
      else setChallenge(r.data.challengeToken ?? '')
      return
    }
    const r = await run(() => authCall('login-otp', { challengeToken: challenge, code }))
    // Full navigation so the server sees the new cookies on the very next request.
    if (r.ok) window.location.assign(next)
  }

  async function resend() {
    const r = await run(() => authCall('login-otp/resend', { challengeToken: challenge }))
    if (r.ok) setInfo('Te enviamos un nuevo código.')
  }

  return (
    <AuthShell title="Iniciar sesión" subtitle={challenge ? 'Escribe el código que enviamos a tu correo.' : undefined}
      footer={!challenge && <>¿No tienes cuenta? <Link href="/register" className="font-semibold text-brand2 dark:text-lime">Regístrate</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {!challenge ? (
          <>
            <Field label="Correo"><Input name="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
            <Field label="Contraseña"><Input name="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
            <div className="text-right"><Link href="/forgot-password" className="text-[13px] font-semibold text-mute hover:text-ink">¿Olvidaste tu contraseña?</Link></div>
          </>
        ) : (
          <Field label="Código de verificación">
            <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required autoFocus value={code} onChange={e => setCode(e.target.value.trim())} className="num text-center tracking-[.3em] font-bold" />
          </Field>
        )}
        <Err>{error}</Err>
        {info && <p className="text-pos text-[13px] font-semibold">{info}</p>}
        <Btn type="submit" v="primary" className="w-full" disabled={busy}>{challenge ? 'Verificar' : 'Continuar'}</Btn>
        {challenge && <Btn v="ghost" className="w-full" disabled={busy} onClick={resend}>Reenviar código</Btn>}
      </form>
    </AuthShell>
  )
}
