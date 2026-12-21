// @vitest-environment node
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCookies, jsonRes, mockFetch, tokens } from '@/lib/server/test-helpers'

let cookieStore: ReturnType<typeof fakeCookies>
vi.mock('next/headers', () => ({ cookies: async () => cookieStore.store }))

const post = async (path: string, body: unknown = {}) => {
  const { POST } = await import('./route')
  return POST(new NextRequest(`http://localhost/api/auth/${path}`, { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ path: path.split('/') }) })
}

describe('/api/auth', () => {
  beforeEach(() => { vi.resetModules(); cookieStore = fakeCookies() })
  afterEach(() => { vi.unstubAllGlobals() })

  it('login-otp stores tokens in cookies and never returns them', async () => {
    mockFetch().mockResolvedValue(jsonRes(tokens('5')))
    const res = await post('login-otp', { challengeToken: 'c', code: '123456' })
    expect(await res.json()).toEqual({ ok: true })
    expect(cookieStore.jar.get('mt_rt')).toBe('rt5')
    expect(cookieStore.jar.get('mt_at')).toBe('at5')
  })

  it('login-otp failure sets no cookies and relays the API detail', async () => {
    mockFetch().mockResolvedValue(jsonRes({ detail: 'Código incorrecto' }, 401))
    const res = await post('login-otp', { challengeToken: 'c', code: '0' })
    expect(res.status).toBe(401)
    expect((await res.json()).detail).toBe('Código incorrecto')
    expect(cookieStore.jar.size).toBe(0)
  })

  it('login relays the challenge', async () => {
    mockFetch().mockResolvedValue(jsonRes({ challengeToken: 'abc' }))
    const res = await post('login', { email: 'a@b.c', password: 'x' })
    expect(await res.json()).toEqual({ challengeToken: 'abc' })
  })

  it('logout revokes at the API and clears cookies even if the API fails', async () => {
    cookieStore = fakeCookies({ mt_rt: 'rt0', mt_at: 'at0' })
    const f = mockFetch().mockRejectedValue(new Error('down'))
    const res = await post('logout')
    expect(res.status).toBe(204)
    expect(JSON.parse(f.mock.calls[0]![1].body)).toEqual({ refreshToken: 'rt0' })
    expect(cookieStore.jar.size).toBe(0)
  })

  it('does not expose refresh or unknown actions', async () => {
    const f = mockFetch()
    expect((await post('refresh', { refreshToken: 'x' })).status).toBe(404)
    expect(f).not.toHaveBeenCalled()
  })
})
