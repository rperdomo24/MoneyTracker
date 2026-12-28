import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Presupuestos } from './budgets'

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) }) }))

const get = vi.fn()
const put = vi.fn()
const del = vi.fn()
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a), POST: (...a: unknown[]) => post(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const usage = (id: number, categoryId: number, name: string, over: Record<string, unknown> = {}, catOver: Record<string, unknown> = {}) => ({
  budget: { id, categoryId, year: 2026, month: 12, amount: id ? 300 : 0, includeChildren: false, rolloverEnabled: false, rolloverMode: 'None', paycheckPeriod: 'Both' },
  category: { id: categoryId, name, type: 'Expense', parentId: null, ...catOver },
  used: 0, directUsed: 0, remaining: 0, progressPercent: 0, hasChildren: false, ...over,
})
const rows = () => [
  usage(5, 1, 'Comida', { used: 120 }),
  usage(0, 2, 'Transporte'),
  usage(0, 3, 'Hogar', { hasChildren: true }),
  usage(0, 4, 'Salario', {}, { type: 'Income' }),
]

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Presupuestos /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, put, del, post, toastSuccess, toastError]) m.mockReset()
  get.mockImplementation(() => ok(rows()))
})

describe('Presupuestos', () => {
  it('lists only categories that have a budget, with the API usage and a summary', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Editar presupuesto de Comida' })).toBeInTheDocument()
    expect(screen.getByText('$120.00 de $300.00')).toBeInTheDocument()
    expect(screen.getByText('40%', { selector: '.num' })).toBeInTheDocument()
    expect(screen.queryByText('Transporte')).not.toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('/api/v1/budgets/monthly', { params: { query: expect.objectContaining({ halfMonth: 0 }) } })
  })

  it('creates a budget on a category without subcategories and without a budget yet', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Presupuesto/ }))
    expect(await screen.findByRole('button', { name: 'Transporte' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hogar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Comida' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Transporte' }))
    await userEvent.type(screen.getByLabelText('Monto'), '150')
    await userEvent.click(screen.getByRole('radio', { name: '2ª quincena' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith('/api/v1/budgets', { body: expect.objectContaining({ categoryId: 2, amount: 150, paycheckPeriod: 'SecondOnly', rolloverEnabled: false }) })
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Presupuesto de $150.00 guardado'))
  })

  it('asks for a category and an amount before calling the API', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Presupuesto/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Elige una categoría')).toBeInTheDocument()
    expect(screen.getByText('Escribe un monto')).toBeInTheDocument()
    expect(put).not.toHaveBeenCalled()
  })

  it('shows the API message and stays open when saving fails', async () => {
    put.mockReturnValue(fail('Budgets on parent categories are not allowed.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar presupuesto de Comida' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Budgets on parent categories are not allowed.')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('deletes a budget and Deshacer creates it again with the same values', async () => {
    del.mockReturnValue(ok())
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar presupuesto de Comida' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/budgets/{id}', { params: { path: { id: 5 } } }))
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/budgets', { body: expect.objectContaining({ categoryId: 1, amount: 300 }) }))
  })

  it('confirms how many budgets will be copied, and Deshacer removes them', async () => {
    let copied = false
    const now = new Date()
    get.mockImplementation((_: string, o: { params?: { query: { month: number } } }) => ok(!o.params || o.params.query.month === now.getMonth() + 1 || copied ? rows() : [usage(0, 1, 'Comida')]))
    post.mockImplementation((path: string) => {
      if (path.includes('reports')) return ok({ categorySummary: [] })
      copied = true
      return ok(1)
    })
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Copiar al mes siguiente' }))
    expect(await screen.findByText(/^Copiar 1 presupuesto a /)).toBeInTheDocument()
    expect(post.mock.calls.some(c => String(c[0]).includes('copy-month'))).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Copiar' }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('1 presupuesto copiado', expect.anything()))
    ;(toastSuccess.mock.calls[0]![1].action.onClick as () => void)()
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/budgets/{id}', { params: { path: { id: 5 } } }))
  })

  it('lists spent categories that have no budget', async () => {
    post.mockImplementation(() => ok({ categorySummary: [{ categoryName: 'Comida', totalSpent: 120 }, { categoryName: 'Taxi', totalSpent: 45 }] }))
    wrap()
    expect(await screen.findByText('Con gasto y sin presupuesto')).toBeInTheDocument()
    expect(screen.getByText('Taxi')).toBeInTheDocument()
    expect(screen.getAllByText('$45.00').length).toBeGreaterThan(0)
  })

  it('moves between months and shows monthly budgets as half in a fortnight', async () => {
    wrap()
    await screen.findByRole('button', { name: 'Editar presupuesto de Comida' })
    const first = get.mock.calls.find(c => c[1]?.params)![1].params.query
    await userEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    await waitFor(() => expect(get.mock.calls.some(c => c[1]?.params && c[1].params.query.month !== first.month)).toBe(true))
    await userEvent.click(screen.getByRole('radio', { name: 'Quincena' }))
    await userEvent.click(screen.getByRole('radio', { name: '1ª quincena' }))
    await waitFor(() => expect(get.mock.calls.some(c => c[1]?.params?.query.halfMonth === 1)).toBe(true))
    expect(await screen.findByText('½ del mensual')).toBeInTheDocument()
    expect(screen.getByText('$120.00 de $150.00')).toBeInTheDocument()
    // Editing still edits the monthly amount, not the half shown.
    await userEvent.click(screen.getByRole('button', { name: 'Editar presupuesto de Comida' }))
    expect(await screen.findByLabelText('Monto')).toHaveValue('300.00')
  })

  it('shows the error with a retry button', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })
})
