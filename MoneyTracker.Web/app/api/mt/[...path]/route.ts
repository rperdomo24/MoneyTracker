import type { NextRequest } from 'next/server'
import { cookies } from 'next/headers'
import { API_BASE, clientHeaders, problem, readBody, relay, sameOrigin, tooLarge } from '@/lib/server/backend'
import { AT, clearSession, getAccessToken, RefreshUnavailable, RT } from '@/lib/server/session'

// Authenticated pass-through to MoneyTracker.Api: adds the Bearer, refreshes once on 401.
// Only /api/v1/* except /api/v1/auth/* (auth has its own handler that manages cookies).
export const dynamic = 'force-dynamic'

// 10 MB attachment plus multipart overhead.
const MAX_BODY = 11 * 1024 * 1024

type Ctx = { params: Promise<{ path: string[] }> }

async function handle(req: NextRequest, { params }: Ctx): Promise<Response> {
  const segments = (await params).path
  // Separators, encodings or dot segments could make fetch() resolve to another path (e.g. into /auth).
  const unsafe = segments.some(s => !s || s === '.' || s === '..' || /[\\/%?#\t\r\n]/.test(s))
  if (unsafe || segments[0] !== 'api' || segments[1] !== 'v1' || segments[2]?.toLowerCase() === 'auth')
    return problem(404, 'Not found.')
  if (req.method !== 'GET' && !sameOrigin(req)) return problem(403, 'Origen no permitido.')

  const target = `${API_BASE}/${segments.join('/')}${req.nextUrl.search}`
  let body: ArrayBuffer | undefined

  const send = (token: string) => {
    const headers = clientHeaders(req)
    for (const k of ['content-type', 'accept', 'if-none-match']) {
      const v = req.headers.get(k)
      if (v) headers.set(k, v)
    }
    headers.set('authorization', `Bearer ${token}`)
    return fetch(target, { method: req.method, headers, body, cache: 'no-store', redirect: 'manual' })
  }
  const signedOut = async () => {
    await clearSession()
    return problem(401, 'Tu sesión expiró. Inicia sesión de nuevo.')
  }

  try {
    const jar = await cookies()
    if (!jar.get(AT)?.value && !jar.get(RT)?.value) return await signedOut()
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const read = await readBody(req, MAX_BODY)
      if (!read) return tooLarge()
      body = read
    }
    const token = await getAccessToken(req)
    if (!token) return await signedOut()
    let res = await send(token)
    if (res.status === 401) {
      const fresh = await getAccessToken(req, true)
      if (!fresh) return await signedOut()
      res = await send(fresh)
    }
    return relay(res)
  } catch (e) {
    if (e instanceof RefreshUnavailable) return problem(e.status, e.status === 429 ? 'Demasiadas solicitudes. Espera un momento.' : 'Servicio no disponible.')
    return problem(502, 'No se pudo contactar al servidor.')
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE }
