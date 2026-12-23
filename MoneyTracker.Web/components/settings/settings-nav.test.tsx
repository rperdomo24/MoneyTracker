import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SettingsNav } from './settings-nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/configuracion/reglas' }))

const profile = vi.hoisted(() => ({ canManageFeatures: false }))
vi.mock('@/lib/api/use-profile', () => ({ useProfile: () => ({ data: profile }) }))

describe('SettingsNav', () => {
  it('offers Invitar and Funciones only to admins', () => {
    profile.canManageFeatures = true
    render(<SettingsNav />)
    expect(screen.getByRole('link', { name: 'Funciones' })).toHaveAttribute('href', '/configuracion/funciones')
    expect(screen.getByRole('link', { name: 'Invitar' })).toBeInTheDocument()
    profile.canManageFeatures = false
  })

  it('lists every section and marks the current one', () => {
    render(<SettingsNav />)
    expect(screen.getAllByRole('link').map(l => l.textContent)).toEqual(['Categorías', 'Comercios', 'Reglas', 'Beneficios', 'Integraciones', 'Perfil'])
    expect(screen.getByRole('link', { name: 'Reglas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Perfil' })).not.toHaveAttribute('aria-current')
  })
})
