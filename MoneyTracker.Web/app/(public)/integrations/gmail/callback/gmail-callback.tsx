'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AuthShell } from '@/components/auth/auth-shell'
import { operationMessage, problemMessage } from '@/lib/api/errors'

// Google redirects here after consent. The one-time code goes to the API through the authenticated proxy.
// The real integrations screen arrives in phase 7; for now this only completes the connection.
export function GmailCallback() {
  const params = useSearchParams()
  const code = params.get('code')
  const state = params.get('state')
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(code && state ? null : { ok: false, message: params.get('error') ? 'Google no autorizó el acceso.' : 'El enlace no es válido.' })
  const sent = useRef(false)

  useEffect(() => {
    if (!code || !state || sent.current) return
    sent.current = true // single-use code
    void fetch('/api/mt/api/v1/email-import/connect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, state }) })
      .then(async res => setResult(res.ok ? { ok: true, message: operationMessage(res) ?? 'Gmail conectado.' } : res.status === 401 ? { ok: false, message: 'Inicia sesión y vuelve a conectar Gmail.' } : { ok: false, message: await problemMessage(res) }))
      .catch(() => setResult({ ok: false, message: 'No se pudo conectar. Inténtalo de nuevo.' }))
  }, [code, state])

  return (
    <AuthShell title="Conectar Gmail" footer={<Link href="/" className="font-semibold text-brand2 dark:text-lime">Volver al inicio</Link>}>
      <p role="status" className={result && !result.ok ? 'text-neg font-semibold' : 'font-semibold'}>{result ? result.message : 'Conectando…'}</p>
    </AuthShell>
  )
}
