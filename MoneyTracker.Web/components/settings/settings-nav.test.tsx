import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SettingsNav } from './settings-nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/configuracion/reglas' }))

describe('SettingsNav', () => {
  it('lists every section and marks the current one', () => {
    render(<SettingsNav />)
    expect(screen.getAllByRole('link').map(l => l.textContent)).toEqual(['Categorías', 'Comercios', 'Reglas', 'Beneficios', 'Integraciones', 'Perfil', 'Invitar'])
    expect(screen.getByRole('link', { name: 'Reglas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Perfil' })).not.toHaveAttribute('aria-current')
  })
})
