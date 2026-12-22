// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCookies, jsonRes, mockFetch, tokens } from './test-helpers'

let cookieStore: ReturnType<typeof fakeCookies>
vi.mock('next/headers', () => ({ cookies: async () => cookieStore.store }))

const req = () => new Request('http://localhost/api/mt/x', { headers: { 'user-agent': 'UA', 'x-forwarded-for': '1.2.3.4' } })

describe('getAccessToken', () => {
  beforeEach(() => { vi.resetModules() })
  afterEach(() => { vi.unstubAllGlobals() })

  it('uses the access cookie without calling the API', async () => {
    cookieStore = fakeCookies({ mt_at: 'cookie-at', mt_rt: 'rt0' })
    const f = mockFetch()
    const { getAccessToken } = await import('./session')
    expect(await getAccessToken(req())).toBe('cookie-at')
    expect(f).not.toHaveBeenCalled()
  })

  it('refreshes when the access cookie is gone, saves the new pair and forwards ip/UA', async () => {
    cookieStore = fakeCookies({ mt_rt: 'rt0' })
    const f = mockFetch().mockResolvedValue(jsonRes(tokens('2')))
    const { getAccessToken } = await import('./session')
    expect(await getAccessToken(req())).toBe('at2')
    expect(cookieStore.jar.get('mt_at')).toBe('at2')
    expect(cookieStore.jar.get('mt_rt')).toBe('rt2')
    const [url, init] = f.mock.calls[0]!
    expect(String(url)).toMatch(/\/api\/v1\/auth\/refresh$/)
    expect(JSON.parse(init.body)).toEqual({ refreshToken: 'rt0' })
    expect(init.headers.get('x-forwarded-for')).toBe('1.2.3.4')
    expect(init.headers.get('user-agent')).toBe('UA')
  })

  it('signs out (clears cookies) when the API rejects the refresh token', async () => {
    cookieStore = fakeCookies({ mt_rt: 'bad', mt_at: 'old' })
    mockFetch().mockResolvedValue(jsonRes({ detail: 'x' }, 401))
    const { getAccessToken } = await import('./session')
    expect(await getAccessToken(req(), true)).toBeNull()
    expect(cookieStore.jar.size).toBe(0)
  })

  it('keeps the session and throws when rate limited', async () => {
    cookieStore = fakeCookies({ mt_rt: 'rt0' })
    mockFetch().mockResolvedValue(jsonRes({}, 429))
    const { getAccessToken, RefreshUnavailable } = await import('./session')
    await expect(getAccessToken(req())).rejects.toBeInstanceOf(RefreshUnavailable)
    expect(cookieStore.jar.get('mt_rt')).toBe('rt0')
  })

  it('returns null without a refresh cookie', async () => {
    cookieStore = fakeCookies()
    const { getAccessToken } = await import('./session')
    expect(await getAccessToken(req())).toBeNull()
  })

  it('reuses a successful refresh for 10 s only', async () => {
    cookieStore = fakeCookies()
    const f = mockFetch().mockImplementation(async () => jsonRes(tokens('4')))
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000)
    const { refreshTokens } = await import('./session')
    await refreshTokens('rt0', req())
    now.mockReturnValue(10_000)
    await refreshTokens('rt0', req())
    expect(f).toHaveBeenCalledTimes(1)
    now.mockReturnValue(11_001)
    await refreshTokens('rt0', req())
    expect(f).toHaveBeenCalledTimes(2)
    now.mockRestore()
  })

  it('forgets a failed refresh at once', async () => {
    cookieStore = fakeCookies()
    const f = mockFetch().mockResolvedValueOnce(jsonRes({}, 500)).mockResolvedValueOnce(jsonRes(tokens('6')))
    const { refreshTokens } = await import('./session')
    await expect(refreshTokens('rt0', req())).rejects.toThrow()
    expect((await refreshTokens('rt0', req()))?.accessToken).toBe('at6')
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('shares one refresh between concurrent callers', async () => {
    cookieStore = fakeCookies({ mt_rt: 'rt0' })
    const f = mockFetch().mockImplementation(async () => { await new Promise(r => setTimeout(r, 10)); return jsonRes(tokens('3')) })
    const { getAccessToken } = await import('./session')
    const [a, b] = await Promise.all([getAccessToken(req()), getAccessToken(req())])
    expect([a, b]).toEqual(['at3', 'at3'])
    expect(f).toHaveBeenCalledTimes(1)
  })
})
