import { vi } from 'vitest'

// In-memory stand-in for next/headers cookies().
export function fakeCookies(initial: Record<string, string> = {}) {
  const jar = new Map(Object.entries(initial))
  return {
    jar,
    store: {
      get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined),
      set: (n: string, v: string) => void jar.set(n, v),
      delete: (n: string) => void jar.delete(n),
    },
  }
}

export const tokens = (suffix = '1') => ({
  accessToken: `at${suffix}`,
  accessTokenExpiresAtUtc: new Date(Date.now() + 15 * 60_000).toISOString(),
  refreshToken: `rt${suffix}`,
  refreshTokenExpiresAtUtc: new Date(Date.now() + 30 * 86_400_000).toISOString(),
})

export const jsonRes = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

export const mockFetch = () => {
  const fn = vi.fn()
  vi.stubGlobal('fetch', fn)
  return fn
}
