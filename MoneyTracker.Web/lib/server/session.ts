import { cookies } from 'next/headers'
import { backendFetch, clientHeaders } from './backend'

export const RT = 'mt_rt'
export const AT = 'mt_at'

export type Tokens = { accessToken: string; accessTokenExpiresAtUtc: string; refreshToken: string; refreshTokenExpiresAtUtc: string }

// Secure cookies need https; MT_INSECURE_COOKIES=1 lets `next start` run over plain http on localhost.
const secure = process.env.NODE_ENV === 'production' && process.env.MT_INSECURE_COOKIES !== '1'
const base = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' }

export async function saveSession(t: Tokens) {
  const c = await cookies()
  c.set(RT, t.refreshToken, { ...base, expires: new Date(t.refreshTokenExpiresAtUtc) })
  // The access cookie expires 60 s before the JWT, so its absence is the "refresh now" signal.
  c.set(AT, t.accessToken, { ...base, expires: new Date(new Date(t.accessTokenExpiresAtUtc).getTime() - 60_000) })
}

export async function clearSession() {
  const c = await cookies()
  c.delete(RT)
  c.delete(AT)
}

export class RefreshUnavailable extends Error {
  constructor(readonly status: number) { super('refresh unavailable') }
}

// The refresh token is single-use: callers share one refresh, and its result stays 10 s for requests still carrying the old cookie.
// Per process (per isolate on Workers) only; across them the API's 10 s reuse grace is the sole protection.
// Expiry is a timestamp, not a timer: Workers may drop timers once the request ends.
const GRACE_MS = 10_000
const inflight = new Map<string, { result: Promise<Tokens | null>; expires: number }>()

export function refreshTokens(refreshToken: string, req: Request): Promise<Tokens | null> {
  for (const [k, v] of inflight) if (v.expires <= Date.now()) inflight.delete(k)
  const hit = inflight.get(refreshToken)
  if (hit) return hit.result
  const entry = { result: doRefresh(refreshToken, req), expires: Infinity }
  inflight.set(refreshToken, entry)
  entry.result.then(() => { entry.expires = Date.now() + GRACE_MS }, () => inflight.delete(refreshToken))
  return entry.result
}

async function doRefresh(refreshToken: string, req: Request): Promise<Tokens | null> {
  const headers = clientHeaders(req)
  headers.set('content-type', 'application/json')
  let res: Response
  try {
    res = await backendFetch('/api/v1/auth/refresh', { method: 'POST', headers, body: JSON.stringify({ refreshToken }) })
  } catch {
    throw new RefreshUnavailable(503)
  }
  if (res.ok) return (await res.json()) as Tokens
  if (res.status === 429 || res.status >= 500) throw new RefreshUnavailable(res.status === 429 ? 429 : 503)
  return null // rejected: expired, revoked or reused
}

// Returns a usable access token, refreshing when the cookie is gone (or `force` after a 401). null = signed out.
export async function getAccessToken(req: Request, force = false): Promise<string | null> {
  const c = await cookies()
  const at = c.get(AT)?.value
  if (at && !force) return at
  const rt = c.get(RT)?.value
  if (!rt) return null
  const tokens = await refreshTokens(rt, req)
  if (!tokens) {
    await clearSession()
    return null
  }
  await saveSession(tokens)
  return tokens.accessToken
}
