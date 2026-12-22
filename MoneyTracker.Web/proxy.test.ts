import { describe, expect, it } from 'vitest'
import { config } from './proxy'

const guarded = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path)

describe('proxy matcher', () => {
  it.each(['/', '/movimientos', '/cuentas/a.b', '/reportes.json', '/favicon.ico/x'])('guards %s', p => expect(guarded(p)).toBe(true))
  it.each(['/branding/favicon-32x32.png', '/favicon.ico', '/_next/static/a.js', '/api/mt/api/v1/accounts'])('skips %s', p => expect(guarded(p)).toBe(false))
})
