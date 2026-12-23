export const API_BASE = (process.env.MT_API_BASE_URL ?? 'http://localhost:5055').replace(/\/$/, '')

// The API's rate limit and audit log use the caller's IP and user agent. Headers start empty, so client x-mt-* never pass.
// Only cf-connecting-ip, or the hop appended by our own proxy (rightmost x-forwarded-for), is trusted.
export function clientHeaders(req: Request): Headers {
  const h = new Headers()
  const ua = req.headers.get('user-agent')
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()
  const key = process.env.MT_PROXY_KEY
  if (ua) h.set('user-agent', ua)
  if (ip) h.set('x-forwarded-for', ip)
  if (key) {
    h.set('x-mt-proxy-key', key)
    if (ip) h.set('x-mt-client-ip', ip)
  }
  return h
}

export const backendFetch = (path: string, init: RequestInit = {}) =>
  fetch(API_BASE + path, { ...init, cache: 'no-store', redirect: 'manual' })

const PASS = ['content-type', 'content-disposition', 'x-operation-message', 'x-created-id', 'retry-after']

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

// Reads at most `limit` bytes, with or without content-length. null = too large.
export async function readBody(req: Request, limit: number): Promise<ArrayBuffer | null> {
  if (Number(req.headers.get('content-length')) > limit) return null
  const chunks: Uint8Array<ArrayBuffer>[] = []
  const reader = req.body?.getReader()
  let size = 0
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return null
    }
    chunks.push(value as Uint8Array<ArrayBuffer>)
  }
  return new Blob(chunks).arrayBuffer()
}

export const tooLarge = () => problem(413, 'La solicitud es demasiado grande.')

// Cookie-authenticated mutations must come from our own origin (defence in depth on top of SameSite=Lax).
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return true
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  try { return new URL(origin).host === host } catch { return false }
}
