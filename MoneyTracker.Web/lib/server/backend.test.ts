// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clientHeaders } from './backend'

const from = (headers: Record<string, string>) => clientHeaders(new Request('http://localhost/', { headers }))
const spoofed = { 'x-forwarded-for': '6.6.6.6, 2.2.2.2', 'x-mt-client-ip': '6.6.6.6', 'x-mt-proxy-key': 'guess' }

describe('clientHeaders', () => {
  afterEach(() => { vi.unstubAllEnvs() })

  it('keeps only the rightmost forwarded ip and drops client x-mt-* headers', () => {
    vi.stubEnv('MT_PROXY_KEY', '')
    const h = from(spoofed)
    expect(h.get('x-forwarded-for')).toBe('2.2.2.2')
    expect(h.has('x-mt-client-ip')).toBe(false)
    expect(h.has('x-mt-proxy-key')).toBe(false)
  })

  it('signs the client ip with the proxy key, preferring cf-connecting-ip', () => {
    vi.stubEnv('MT_PROXY_KEY', 'secret')
    const h = from({ ...spoofed, 'cf-connecting-ip': '3.3.3.3' })
    expect([h.get('x-mt-proxy-key'), h.get('x-mt-client-ip'), h.get('x-forwarded-for')]).toEqual(['secret', '3.3.3.3', '3.3.3.3'])
  })
})
