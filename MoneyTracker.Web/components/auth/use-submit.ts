'use client'
import { useState } from 'react'
import type { AuthResult } from '@/lib/api/auth-client'

// Runs one auth request at a time and exposes busy + the error to show under the form.
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run<T>(call: () => Promise<AuthResult<T>>): Promise<AuthResult<T>> {
    setBusy(true)
    setError('')
    const r = await call()
    setBusy(false)
    if (!r.ok) setError(r.message)
    return r
  }
  return { busy, error, setError, run }
}
