import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CommandMenu } from './command-menu'

const accounts = [{ id: 7, name: 'Banco Azul', bankName: 'Azul' }, { id: 8, name: 'Oculta', isHidden: true }]
const ok = (data: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (path: string) => ok(path === '/api/v1/accounts' ? accounts : []), POST: (...a: unknown[]) => post(...a) } }))
// cmdk measures its list with ResizeObserver and scrolls the selected item into view; jsdom has neither.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
Element.prototype.scrollIntoView ??= () => {}

describe('CommandMenu', () => {
  it('lists visible accounts and opens the one picked', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'], shouldAdvanceTime: true })
    const go = vi.fn()
    render(<QueryClientProvider client={new QueryClient()}><CommandMenu open onOpenChange={() => {}} go={go} run={vi.fn()} /></QueryClientProvider>)
    const item = await screen.findByText('Banco Azul')
    expect(screen.queryByText('Oculta')).not.toBeInTheDocument()
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(item)
    vi.advanceTimersByTime(20)
    expect(go).toHaveBeenCalledWith('/cuentas/7')
    vi.useRealTimers()
  })

  it('searches movements in the API and links to all of them', async () => {
    post.mockImplementation(() => ok({ transactions: [{ id: 1, merchantName: 'Pollo Campero', date: '2026-12-20T00:00:00', amount: -11.5 }] }))
    const go = vi.fn()
    const user = userEvent.setup()
    render(<QueryClientProvider client={new QueryClient()}><CommandMenu open onOpenChange={() => {}} go={go} run={vi.fn()} /></QueryClientProvider>)
    await user.type(screen.getByRole('combobox'), 'pollo')
    expect(await screen.findByText('Pollo Campero')).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/api/v1/transactions/search', { body: expect.objectContaining({ timePeriod: 'AllTime', searchText: 'pollo' }) })
    await user.click(screen.getByText('Ver todos en Movimientos'))
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/movimientos?period=AllTime&q=pollo'))
  })
})
