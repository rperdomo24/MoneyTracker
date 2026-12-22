import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Cuentas } from './accounts-screen'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))
vi.mock('@/lib/api/dashboard', () => ({ useDashboardSummary: () => ({ data: { netWorth: 1500, totalAssets: 2000, totalLiabilities: 500 } }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const accounts = [
  { id: 1, name: 'Visa Oro', type: 'Credit', icon: 'CreditCard', color: '#6366f1', bankName: 'Banco', currentBalance: -300, creditLimit: 1000, availableCredit: 700, isOverLimit: false, cutDay: 15, paymentDay: 5, includeInNetWorth: true, isHidden: false },
  { id: 2, name: 'Corriente', type: 'Checking', icon: 'Wallet', currentBalance: 1800, includeInNetWorth: false, isHidden: false },
  { id: 3, name: 'Vieja', type: 'Cash', currentBalance: 0, includeInNetWorth: true, isHidden: true },
]
const benefits = [{ id: 1, accountId: 1, name: 'Super', benefitRate: 0.05, isActive: true }, { id: 2, accountId: 1, name: 'Viejo', benefitRate: 0.01, isActive: false }]
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Cuentas /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, toastSuccess]) m.mockReset()
  get.mockImplementation((path: string) => ok(path.includes('benefits') ? benefits : accounts))
})

describe('Cuentas', () => {
  it('shows the net worth, cards with their limit and active benefits, accounts and hidden ones', async () => {
    wrap()
    const cards = await screen.findByRole('region', { name: 'Tarjetas' })
    expect(screen.getByText('$1,500.00')).toBeInTheDocument()
    expect(within(cards).getByText('$300.00')).toBeInTheDocument()
    expect(within(cards).getByText('$1,000.00')).toBeInTheDocument()
    expect(within(cards).getByText('Día 15 · Día 5')).toBeInTheDocument()
    expect(within(cards).getByRole('list', { name: 'Beneficios de Visa Oro' })).toHaveTextContent('Super5 %')
    expect(within(cards).queryByText('Viejo')).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Cuentas' })).getByText('Fuera del balance global')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Ocultas' })).getByRole('link', { name: 'Ver Vieja' })).toHaveAttribute('href', '/cuentas/3')
  })

  it('creates a credit card with the debt as a negative opening balance', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Cuenta$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Mastercard')
    await userEvent.selectOptions(screen.getByLabelText('Tipo'), 'Credit')
    await userEvent.type(screen.getByLabelText('Deuda actual'), '120')
    await userEvent.type(screen.getByLabelText('Límite'), '2000')
    await userEvent.type(screen.getByLabelText('Día de corte'), '20')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/accounts/with-initial-balance', { body: { account: expect.objectContaining({ name: 'Mastercard', type: 'Credit', creditLimit: 2000, cutDay: 20, paymentDay: null, icon: 'CreditCard', includeInNetWorth: true, isHidden: false }), initialBalance: -120 } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Cuenta creada'))
  })

  it('validates and shows the API message when saving fails', async () => {
    post.mockReturnValue(fail('A record with the same name already exists.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Cuenta$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un nombre')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
    await userEvent.type(screen.getByLabelText('Nombre'), 'Corriente')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ya existe un registro con ese nombre.')).toBeInTheDocument()
  })

  it('edits keeping the type fixed and can hide the account', async () => {
    put.mockReturnValue(ok())
    wrap()
    const region = await screen.findByRole('region', { name: 'Cuentas' })
    await userEvent.click(within(region).getByRole('button', { name: 'Editar' }))
    expect(await screen.findByLabelText('Tipo')).toBeDisabled()
    await userEvent.click(screen.getByRole('switch', { name: 'Ocultar de las listas' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/accounts/{id}', { params: { path: { id: 2 } }, body: expect.objectContaining({ id: 2, name: 'Corriente', type: 'Checking', isHidden: true, includeInNetWorth: false }) }))
  })

  it('adjusts a balance and a card debt', async () => {
    post.mockReturnValue(ok())
    wrap()
    const region = await screen.findByRole('region', { name: 'Cuentas' })
    await userEvent.click(within(region).getByRole('button', { name: 'Ajustar saldo' }))
    const value = await screen.findByLabelText('Saldo correcto')
    expect(value).toHaveValue('1800.00')
    await userEvent.clear(value)
    await userEvent.type(value, '1750.25')
    await userEvent.type(screen.getByLabelText('Motivo'), 'Cuadre')
    await userEvent.click(screen.getByRole('button', { name: 'Ajustar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/accounts/{id}/adjust-balance', { params: { path: { id: 2 } }, body: { newBalance: 1750.25, reason: 'Cuadre' } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Saldo ajustado'))
    await userEvent.click(within(screen.getByRole('region', { name: 'Tarjetas' })).getByRole('button', { name: 'Ajustar saldo' }))
    const debt = await screen.findByLabelText('Deuda correcta')
    expect(debt).toHaveValue('300.00')
    await userEvent.clear(debt)
    await userEvent.type(debt, '100')
    await userEvent.click(screen.getByRole('button', { name: 'Ajustar' }))
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/api/v1/accounts/{id}/adjust-balance', { params: { path: { id: 1 } }, body: { newBalance: -100, reason: null } }))
  })

  it('shows the error with retry when the accounts cannot load', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})
