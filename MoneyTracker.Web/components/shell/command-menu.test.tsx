import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CommandMenu } from './command-menu'

const accounts = [{ id: 7, name: 'Banco Azul', bankName: 'Azul' }, { id: 8, name: 'Oculta', isHidden: true }]
vi.mock('@/lib/api/client', () => ({ api: { GET: () => Promise.resolve({ response: new Response(null, { status: 200 }), data: accounts }) } }))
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
})
