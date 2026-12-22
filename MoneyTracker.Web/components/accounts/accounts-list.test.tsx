import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountsList } from './accounts-list'

const toast = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign((...a: unknown[]) => toast(...a), { success: vi.fn(), error: vi.fn() }) }))
vi.mock('next/navigation', () => ({ usePathname: () => '/cuentas/2' }))
vi.mock('@/lib/api/dashboard', () => ({ useDashboardSummary: () => ({ data: { netWorth: 700, totalAssets: 1000, totalLiabilities: 300 } }) }))

const get = vi.fn()
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a) } }))
const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })

const accounts = [
  { id: 1, name: 'Visa Oro', type: 'Credit', icon: 'CreditCard', color: '#1d3fd1', currentBalance: -300, creditLimit: 1000, includeInNetWorth: true },
  { id: 2, name: 'Corriente', type: 'Checking', icon: 'Wallet', bankName: 'Banco', currentBalance: 1000, includeInNetWorth: true },
  { id: 3, name: 'Efectivo', type: 'Cash', currentBalance: 50, includeInNetWorth: false },
  { id: 4, name: 'Vieja', type: 'Bank', currentBalance: 0, includeInNetWorth: true, isHidden: true },
]
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AccountsList /></QueryClientProvider>)

beforeEach(() => { for (const m of [get, post, toast]) m.mockReset(); get.mockImplementation(() => ok(accounts)) })

describe('AccountsList (Mis cuentas)', () => {
  it('shows the headline from the dashboard, groups with subtotals and the manage link', async () => {
    wrap()
    expect(await screen.findByText('$700.00')).toBeInTheDocument()
    expect(screen.getByText('2 de 3 cuentas incluidas')).toBeInTheDocument()
    expect(screen.getByText('−$300.00', { selector: 'div.num' })).toBeInTheDocument()
    const banks = screen.getByRole('region', { name: 'Bancos y efectivo' })
    expect(within(banks).getByRole('link', { name: /Corriente/ })).toHaveAttribute('aria-current', 'page')
    expect(within(screen.getByRole('region', { name: 'Tarjetas' })).getByRole('img', { name: 'Uso del crédito 30%' })).toBeInTheDocument()
    expect(screen.queryByText('Vieja')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Administrar cuentas' })).toHaveAttribute('href', '/cuentas')
  })

  it('filters by assets and debts', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('radio', { name: 'Deudas' }))
    expect(screen.getByRole('region', { name: 'Tarjetas' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Bancos y efectivo' })).not.toBeInTheDocument()
  })

  it('counts or stops counting an account in the global balance, with undo', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('switch', { name: 'Contar Efectivo en el balance global' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/accounts/{id}/toggle-net-worth', { params: { path: { id: 3 } } }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Efectivo ahora cuenta en el balance', expect.objectContaining({ action: expect.objectContaining({ label: 'Deshacer' }) })))
    const undo = toast.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
  })
})
