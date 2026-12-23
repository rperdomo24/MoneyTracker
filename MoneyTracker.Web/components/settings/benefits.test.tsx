import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Beneficios } from './benefits'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })
const benefits = [
  { id: 1, accountId: 1, name: 'Supermercado', categoryId: 5, merchantPattern: null, benefitType: 'Cashback', benefitRate: 0.05, maxMonthlyCap: 50, isActive: true, accountName: 'Visa Oro', categoryName: 'Comida' },
  { id: 2, accountId: 1, name: 'Gasolina', categoryId: null, merchantPattern: 'shell', benefitType: 'Points', benefitRate: 0.02, maxMonthlyCap: null, isActive: false, accountName: 'Visa Oro', categoryName: null },
]
const accounts = [{ id: 1, name: 'Visa Oro', type: 'Credit' }, { id: 2, name: 'Efectivo', type: 'Cash' }]
const categories = [{ id: 5, name: 'Comida', type: 'Expense' }]
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Beneficios /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess]) m.mockReset()
  get.mockImplementation((path: string) => ok(path.includes('accounts') ? accounts : path.includes('categories') ? categories : benefits))
})

describe('Beneficios', () => {
  it('lists benefits with their rate and conditions', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Editar Supermercado' })).toHaveTextContent('Visa Oro · 5 % reembolso · en Comida · hasta $50.00 al mes')
    expect(screen.getByRole('button', { name: 'Editar Gasolina' })).toHaveTextContent('Inactivo')
  })

  it('creates a benefit sending the rate as a fraction and offering only credit cards', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Beneficio$/ }))
    const card = await screen.findByLabelText('Tarjeta')
    expect(within(card).queryByRole('option', { name: 'Efectivo' })).not.toBeInTheDocument()
    await userEvent.selectOptions(card, '1')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Restaurantes')
    await userEvent.type(screen.getByPlaceholderText('Ej. 5'), '7')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/card-benefits', { body: { accountId: 1, name: 'Restaurantes', categoryId: null, merchantPattern: null, benefitType: 'Cashback', benefitRate: 0.07, maxMonthlyCap: null, isActive: true } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Beneficio creado'))
  })

  it('validates before calling the API', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Beneficio$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Elige una tarjeta', { selector: ':not(option)' })).toBeInTheDocument()
    expect(screen.getByText('Escribe un nombre')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('edits showing the rate as a percent and shows the API message on failure', async () => {
    put.mockReturnValue(fail('Benefit rate must be between 0 and 1 (e.g. 0.05 = 5%).'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Supermercado' }))
    expect(await screen.findByPlaceholderText('Ej. 5')).toHaveValue('5')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/card-benefits/{id}', { params: { path: { id: 1 } }, body: expect.objectContaining({ id: 1, benefitRate: 0.05, categoryId: 5, maxMonthlyCap: 50 }) }))
    expect(await screen.findByText('La tasa del beneficio debe estar entre 0 y 1 (0.05 = 5%).')).toBeInTheDocument()
  })

  it('asks before deleting', async () => {
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Gasolina' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('¿Eliminar este beneficio?')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/card-benefits/{id}', { params: { path: { id: 2 } } }))
  })
})
