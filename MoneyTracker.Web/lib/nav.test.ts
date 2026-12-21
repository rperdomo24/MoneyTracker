import { describe, expect, it } from 'vitest'
import { hasBack, isActive, NAV, pageTitle } from './nav'

const item = (k: string) => NAV.find(i => i.key === k)!

describe('nav', () => {
  it('keeps sections highlighted on sub-routes but not Inicio everywhere', () => {
    expect(isActive(item('inicio'), '/')).toBe(true)
    expect(isActive(item('inicio'), '/movimientos')).toBe(false)
    expect(isActive(item('planear'), '/planear/metas')).toBe(true)
    expect(isActive(item('configuracion'), '/configuracion/perfil')).toBe(true)
    expect(isActive(item('cuentas'), '/cuentas/12')).toBe(true)
    expect(isActive(item('cuentas'), '/cuentasx')).toBe(false)
  })

  it('titles pages and shows Back only on details', () => {
    expect(pageTitle('/movimientos')).toBe('Movimientos')
    expect(pageTitle('/cuentas/12')).toBe('Cuenta')
    expect(hasBack('/prestamos/3')).toBe(true)
    expect(hasBack('/prestamos')).toBe(false)
  })
})
