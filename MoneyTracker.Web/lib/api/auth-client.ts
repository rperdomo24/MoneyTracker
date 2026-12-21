import { GENERIC_ERROR, operationMessage, problemMessage } from './errors'

export type AuthResult<T> = { ok: true; data: T; message?: string } | { ok: false; status: number; message: string }

// Browser-side call to the BFF auth handlers (tokens never reach JS: they live in httpOnly cookies).
export async function authCall<T = unknown>(path: string, body?: unknown, method: 'GET' | 'POST' = 'POST'): Promise<AuthResult<T>> {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!res.ok) return { ok: false, status: res.status, message: await problemMessage(res) }
    const text = await res.text()
    return { ok: true, data: (text ? JSON.parse(text) : null) as T, message: operationMessage(res) }
  } catch {
    return { ok: false, status: 0, message: GENERIC_ERROR }
  }
}

export async function signOut() {
  await authCall('logout')
  // Full reload on purpose: drops every in-memory query cache of the previous user.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = '/login'
}
