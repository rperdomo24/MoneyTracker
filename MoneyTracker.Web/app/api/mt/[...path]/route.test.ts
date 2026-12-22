// @vitest-environment node
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCookies, jsonRes, mockFetch, tokens } from '@/lib/server/test-helpers'

let cookieStore: ReturnType<typeof fakeCookies>
vi.mock('next/headers', () => ({ cookies: async () => cookieStore.store }))

const call = async (path: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}) => {
  const { GET, POST } = await import('./route')
  const handler = (init.method ?? 'GET') === 'GET' ? GET : POST
  return handler(new NextRequest(`http://localhost/api/mt/${path}`, init), { params: Promise.resolve({ path: path.split('?')[0]!.split('/') }) })
}

describe('/api/mt proxy', () => {
  beforeEach(() => { vi.resetModules(); cookieStore = fakeCookies({ mt_at: 'at0', mt_rt: 'rt0' }) })
  afterEach(() => { vi.unstubAllGlobals() })

  it('adds the Bearer, keeps the query and relays the operation message', async () => {
    const f = mockFetch().mockResolvedValue(jsonRes({ ok: 1 }, 200, { 'x-operation-message': 'Hecho' }))
    const res = await call('api/v1/accounts?x=1')
    expect(res.status).toBe(200)
    expect(res.headers.get('x-operation-message')).toBe('Hecho')
    const [url, init] = f.mock.calls[0]!
    expect(String(url)).toBe('http://localhost:5055/api/v1/accounts?x=1')
    expect(init.headers.get('authorization')).toBe('Bearer at0')
  })

  it('refreshes once on 401 and retries with the new token', async () => {
    const f = mockFetch()
      .mockResolvedValueOnce(jsonRes({}, 401))
      .mockResolvedValueOnce(jsonRes(tokens('9')))
      .mockResolvedValueOnce(jsonRes({ ok: 1 }))
    const res = await call('api/v1/accounts')
    expect(res.status).toBe(200)
    expect(f.mock.calls[2]![1].headers.get('authorization')).toBe('Bearer at9')
  })

  it('answers 401 and clears the cookies when the refresh is rejected', async () => {
    mockFetch().mockResolvedValueOnce(jsonRes({}, 401)).mockResolvedValueOnce(jsonRes({}, 401))
    const res = await call('api/v1/accounts')
    expect(res.status).toBe(401)
    expect(cookieStore.jar.size).toBe(0)
  })

  it('refuses auth routes and anything outside /api/v1', async () => {
    const f = mockFetch()
    expect((await call('api/v1/auth/login', { method: 'POST', body: '{}' })).status).toBe(404)
    expect((await call('openapi/v1.json')).status).toBe(404)
    expect(f).not.toHaveBeenCalled()
  })

  it.each(['api/v1/..%5cauth/login', 'api/v1/..\\auth/login', 'api/v1/x%2f..%2fauth%2flogin', 'api/v1/AUTH/login', 'api/v1/accounts%3Fx', 'api/v1/%252e%252e/auth', 'api/v1/a\tb', 'api/v1//auth/login'])('rejects the path %j', async path => {
    const f = mockFetch()
    expect((await call(path, { method: 'POST', body: '{}' })).status).toBe(404)
    expect(f).not.toHaveBeenCalled()
  })

  it('answers 413 for a declared or streamed body over 11 MB', async () => {
    const f = mockFetch()
    const declared = await call('api/v1/accounts', { method: 'POST', body: '{}', headers: { 'content-length': String(11 * 1024 * 1024 + 1) } })
    const streamed = await call('api/v1/accounts', { method: 'POST', body: 'x'.repeat(11 * 1024 * 1024 + 1) })
    expect([declared.status, streamed.status]).toEqual([413, 413])
    expect(f).not.toHaveBeenCalled()
  })

  it('answers 401 without reading the body when there is no session cookie', async () => {
    cookieStore = fakeCookies()
    const { POST } = await import('./route')
    const req = new NextRequest('http://localhost/api/mt/api/v1/accounts', { method: 'POST', body: '{}' })
    const res = await POST(req, { params: Promise.resolve({ path: ['api', 'v1', 'accounts'] }) })
    expect(res.status).toBe(401)
    expect(req.bodyUsed).toBe(false)
  })

  it('rejects cross-origin mutations', async () => {
    const f = mockFetch()
    const res = await call('api/v1/accounts', { method: 'POST', body: '{}', headers: { origin: 'https://evil.example', host: 'localhost' } })
    expect(res.status).toBe(403)
    expect(f).not.toHaveBeenCalled()
  })
})
