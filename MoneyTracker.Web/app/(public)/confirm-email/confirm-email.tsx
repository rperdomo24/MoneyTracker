'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { authCall } from '@/lib/api/auth-client'

export function ConfirmEmail() {
  const params = useSearchParams()
  const userId = params.get('userId')
  const code = params.get('code')
  const [state, setState] = useState<{ ok: boolean; message: string } | null>(userId && code ? null : { ok: false, message: 'El enlace no es válido.' })
  const sent = useRef(false)

  useEffect(() => {
    if (!userId || !code || sent.current) return
    sent.current = true // the code is single-use: never post twice (React strict mode re-runs effects in dev)
    void authCall('confirm-email', { userId, code }).then(r => setState({ ok: r.ok, message: r.ok ? (r.message ?? 'Correo confirmado.') : r.message }))
  }, [userId, code])

  return (
    <AuthShell title="Confirmar correo" footer={<Link href="/login" className="font-semibold text-brand2 dark:text-lime">Ir a iniciar sesión</Link>}>
      <p role="status" className={state && !state.ok ? 'text-neg font-semibold' : 'font-semibold'}>{state ? state.message : 'Confirmando…'}</p>
    </AuthShell>
  )
}
