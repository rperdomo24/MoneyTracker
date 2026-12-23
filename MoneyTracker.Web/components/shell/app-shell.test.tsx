import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from './app-shell'

const push = vi.fn()
let pathname = '/movimientos'
vi.mock('next/navigation', () => ({ usePathname: () => pathname, useRouter: () => ({ push, back: vi.fn() }) }))
vi.mock('@/lib/api/email-import', () => ({ usePendingEmails: () => ({ data: [] }) }))
vi.mock('@/lib/api/use-profile', () => ({ useHasFeature: () => false, useProfile: () => ({ data: { features: ['sms_import'], displayName: 'Ana Pérez', email: 'ana@example.com', avatarDataUrl: 'data:image/png;base64,AAAA' } }) }))
vi.mock('@/lib/api/dashboard', () => ({ useDashboardSummary: () => ({ data: { netWorth: 1234.5, totalAssets: 1234.5, totalLiabilities: 0 } }) }))
vi.mock('@/lib/api/notifications', () => ({ useUnreadCount: () => ({ data: 3 }), useNotifications: () => ({ data: [], isPending: false, isError: false }) }))
vi.mock('sonner', () => ({ Toaster: () => null, toast: vi.fn() }))
vi.mock('@/components/accounts/accounts-list', () => ({ AccountsList: () => <p>lista de cuentas</p> }))

const renderShell = () => render(<QueryClientProvider client={new QueryClient()}><AppShell><p>contenido</p></AppShell></QueryClientProvider>)

beforeEach(() => { push.mockClear(); pathname = '/movimientos'; localStorage.clear() })

describe('AppShell', () => {
  it('marks the current route in both navs and shows the user', () => {
    renderShell()
    expect(document.querySelector('aside img[src^="data:"]')).toHaveAttribute('src', 'data:image/png;base64,AAAA')
    for (const nav of screen.getAllByRole('navigation', { name: 'Principal' })) {
      expect(within(nav).getByRole('link', { name: /Movimientos/ })).toHaveAttribute('aria-current', 'page')
      expect(within(nav).getByRole('link', { name: /Inicio/ })).not.toHaveAttribute('aria-current')
    }
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Movimientos')
  })

  it('greets by first name on Inicio', () => {
    pathname = '/'
    renderShell()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hola, Ana')
  })

  it('"Más" opens the sheet with the secondary routes', async () => {
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Más' }))
    const dialog = screen.getByRole('dialog', { name: 'Más' })
    expect(within(dialog).getByRole('link', { name: /Calendario/ })).toHaveAttribute('href', '/calendario')
    expect(within(dialog).getByRole('link', { name: /Reportes/ })).toBeInTheDocument()
  })

  it('Ctrl+K opens search and selecting a route navigates', async () => {
    renderShell()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Buscar' })
    await userEvent.click(within(dialog).getByText('Calendario'))
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/calendario'))
  })

  it('unpinning the accounts panel removes it and remembers the choice', async () => {
    renderShell()
    expect(screen.getByRole('complementary', { name: 'Mis cuentas' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Desfijar panel' }))
    expect(screen.queryByRole('complementary', { name: 'Mis cuentas' })).not.toBeInTheDocument()
    expect(localStorage.getItem('mt:pinned')).toBe('0')
    expect(screen.getByRole('button', { name: /Mis cuentas/ })).toBeInTheDocument()
  })

  it('starts unpinned when the preference says so', () => {
    localStorage.setItem('mt:pinned', '0')
    renderShell()
    expect(screen.queryByRole('complementary', { name: 'Mis cuentas' })).not.toBeInTheDocument()
  })

  it('the speed dial lists the quick actions', async () => {
    renderShell()
    await userEvent.click(screen.getByRole('button', { name: 'Accesos rápidos' }))
    expect(within(screen.getByRole('menu')).getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Gasto', 'Ingreso', 'Transferir', 'Pegar SMS', 'Pagar tarjeta', 'Cobrar préstamo'])
  })
})
