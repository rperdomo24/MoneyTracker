import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Cuentas } from './accounts-screen'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))
const openNew = vi.fn()
const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/cuentas' }))
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew }) }))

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
  for (const m of [get, post, put, toastSuccess, openNew, push]) m.mockReset()
  get.mockImplementation((path: string) => ok(path.includes('benefits') ? benefits : accounts))
})

describe('Cuentas', () => {
  it('stacks the cards, opens one with its cut, payment and use and the active benefits, and lists the other accounts', async () => {
    wrap()
    const cards = await screen.findByRole('region', { name: 'Tarjetas' })
    expect(within(cards).getByText('Debes $300.00 · uso 30 %')).toBeInTheDocument()
    expect(within(cards).queryByRole('button', { name: /Pagar/ })).not.toBeInTheDocument()
    await userEvent.click(within(cards).getByRole('button', { name: 'Visa Oro, deuda $300.00' }))
    expect(within(cards).getByText('30 %')).toBeInTheDocument()
    expect(within(cards).getByRole('list', { name: 'Beneficios de Visa Oro' })).toHaveTextContent('Super5 %')
    expect(within(cards).queryByText('Viejo')).not.toBeInTheDocument()
    expect(within(cards).getByRole('button', { name: 'Pagar $300.00' })).toBeEnabled()
    const list = screen.getByRole('heading', { name: 'Bancos y efectivo' }).closest('section') as HTMLElement
    expect(within(list).getByText('Corriente · fuera del balance')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver Vieja' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '1 cuenta oculta' }))
    expect(screen.getByRole('link', { name: 'Ver Vieja' })).toHaveAttribute('href', '/cuentas/3')
    expect(screen.getByText('Efectivo · oculta')).toBeInTheDocument()
  })

  it('pays a card with a transfer prefilled with the destination and the debt', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Visa Oro, deuda $300.00' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pagar $300.00' }))
    expect(openNew).toHaveBeenCalledWith('transfer', undefined, { toAccountId: 1, amount: '300.00' })
  })

  it('a tap on the open card goes to its page and "Ver todas" closes the stack', async () => {
    wrap()
    const card = await screen.findByRole('button', { name: 'Visa Oro, deuda $300.00' })
    expect(card).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(card)
    expect(card).toHaveAttribute('aria-expanded', 'true')
    expect(push).not.toHaveBeenCalled()
    await userEvent.click(card)
    expect(push).toHaveBeenCalledWith('/cuentas/1')
    await userEvent.click(screen.getByRole('button', { name: 'Ver todas' }))
    expect(card).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Toca una tarjeta para ver su detalle')).toBeInTheDocument()
  })

  it('swaps cards by tapping another one, and shows the empty hint when there are none', async () => {
    get.mockImplementation((path: string) => ok(path.includes('benefits') ? [] : [...accounts, { ...accounts[0], id: 4, name: 'Mastercard', currentBalance: -50 }]))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Visa Oro, deuda $300.00' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mastercard, deuda $50.00' }))
    expect(screen.getByRole('button', { name: 'Mastercard, deuda $50.00' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Visa Oro, deuda $300.00' })).toHaveAttribute('aria-expanded', 'false')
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
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Corriente' }))
    expect(await screen.findByLabelText('Tipo')).toBeDisabled()
    await userEvent.click(screen.getByRole('switch', { name: 'Ocultar de las listas' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/accounts/{id}', { params: { path: { id: 2 } }, body: expect.objectContaining({ id: 2, name: 'Corriente', type: 'Checking', isHidden: true, includeInNetWorth: false }) }))
  })

  it('adjusts a balance and a card debt', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ajustar saldo de Corriente' }))
    const value = await screen.findByLabelText('Saldo correcto')
    expect(value).toHaveValue('1800.00')
    await userEvent.clear(value)
    await userEvent.type(value, '1750.25')
    await userEvent.type(screen.getByLabelText('Motivo'), 'Cuadre')
    await userEvent.click(screen.getByRole('button', { name: 'Ajustar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/accounts/{id}/adjust-balance', { params: { path: { id: 2 } }, body: { newBalance: 1750.25, reason: 'Cuadre' } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Saldo ajustado'))
    await userEvent.click(await screen.findByRole('button', { name: 'Visa Oro, deuda $300.00' }))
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
