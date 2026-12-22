import { cookies } from 'next/headers'
import type { NextRequest } from 'next/server'
import { backendFetch, clientHeaders, problem, readBody, relay, sameOrigin, tooLarge } from '@/lib/server/backend'
import { clearSession, RT, saveSession, type Tokens } from '@/lib/server/session'

// Browser-facing auth: forwards credentials to the API and keeps the tokens in httpOnly cookies only.
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ path: string[] }> }

const PASSTHROUGH = new Set(['login-otp/resend', 'register', 'forgot-password', 'reset-password', 'confirm-email', 'resend-confirmation', 'invite-register'])

const MAX_BODY = 16 * 1024

async function forward(req: Request, apiPath: string, body: ArrayBuffer): Promise<Response> {
  const headers = clientHeaders(req)
  headers.set('content-type', 'application/json')
  try {
    return await backendFetch(`/api/v1/auth/${apiPath}`, { method: 'POST', headers, body })
  } catch {
    return problem(502, 'No se pudo contactar al servidor.')
  }
}

export async function POST(req: NextRequest, { params }: Ctx): Promise<Response> {
  if (!sameOrigin(req)) return problem(403, 'Origen no permitido.')
  const path = (await params).path.join('/')
  const payload = await readBody(req, MAX_BODY)
  if (!payload) return tooLarge()

  if (path === 'login-otp') {
    const res = await forward(req, 'login-otp', payload)
    if (!res.ok) return relay(res)
    await saveSession((await res.json()) as Tokens)
    return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } })
  }

  if (path === 'login') {
    const res = await forward(req, 'login', payload)
    if (!res.ok) return relay(res)
    const body = (await res.json()) as { challengeToken?: string; otpExpiresAtUtc?: string; tokens?: Tokens | null }
    // Two-step verification off: the API already returned the tokens, which stay in httpOnly cookies and never reach the page.
    if (body.tokens) {
      await saveSession(body.tokens)
      return Response.json({ otpRequired: false }, { headers: { 'cache-control': 'no-store' } })
    }
    return Response.json({ otpRequired: true, challengeToken: body.challengeToken, otpExpiresAtUtc: body.otpExpiresAtUtc }, { headers: { 'cache-control': 'no-store' } })
  }

  if (path === 'logout') {
    const rt = (await cookies()).get(RT)?.value
    if (rt) {
      const headers = clientHeaders(req)
      headers.set('content-type', 'application/json')
      // Best effort: the local session ends even if the API is unreachable.
      await backendFetch('/api/v1/auth/logout', { method: 'POST', headers, body: JSON.stringify({ refreshToken: rt }) }).catch(() => null)
    }
    await clearSession()
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
  }

  return PASSTHROUGH.has(path) ? relay(await forward(req, path, payload)) : problem(404, 'Not found.')
}

export async function GET(req: NextRequest, { params }: Ctx): Promise<Response> {
  const path = (await params).path
  if (path.length !== 2 || path[0] !== 'invitations') return problem(404, 'Not found.')
  try {
    return relay(await backendFetch(`/api/v1/auth/invitations/${encodeURIComponent(path[1]!)}`, { headers: clientHeaders(req) }))
  } catch {
    return problem(502, 'No se pudo contactar al servidor.')
  }
}
