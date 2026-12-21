export const API_BASE = (process.env.MT_API_BASE_URL ?? 'http://localhost:5055').replace(/\/$/, '')

// The API's rate limit and audit log use the caller's IP and user agent, so forward what the browser/proxy sent.
export function clientHeaders(req: Request): Headers {
  const h = new Headers()
  const ua = req.headers.get('user-agent')
  const xff = req.headers.get('x-forwarded-for')
  if (ua) h.set('user-agent', ua)
  if (xff) h.set('x-forwarded-for', xff)
  return h
}

export const backendFetch = (path: string, init: RequestInit = {}) =>
  fetch(API_BASE + path, { ...init, cache: 'no-store', redirect: 'manual' })

const PASS = ['content-type', 'content-disposition', 'x-operation-message', 'retry-after']

// Relays status, body and the few headers the client needs; never forwards Set-Cookie or encoding headers.
export function relay(res: Response): Response {
  const h = new Headers({ 'cache-control': 'no-store' })
  for (const k of PASS) {
    const v = res.headers.get(k)
    if (v) h.set(k, v)
  }
  return new Response(res.status === 204 || res.status === 304 ? null : res.body, { status: res.status, headers: h })
}

export const problem = (status: number, detail: string) =>
  Response.json({ status, detail }, { status, headers: { 'cache-control': 'no-store', 'content-type': 'application/problem+json' } })

// Cookie-authenticated mutations must come from our own origin (defence in depth on top of SameSite=Lax).
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try { return new URL(origin).host === host } catch { return false }
}
