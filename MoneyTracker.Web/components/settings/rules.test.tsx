import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Reglas } from './rules'

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const rules = [
  { id: 1, name: 'Super', isEnabled: true, applyToHistorical: true, applyFromDate: null, order: 0, conditions: [{ field: 'Name', operator: 'Contains', value: 'wal' }], actions: [{ actionType: 'SetCategory', categoryId: 5, merchantId: null, stringValue: null }] },
  { id: 2, name: 'Café', isEnabled: false, applyToHistorical: false, applyFromDate: null, order: 1, conditions: [{ field: 'Amount', operator: 'LessThan', value: '-3' }], actions: [{ actionType: 'SetName', categoryId: null, merchantId: null, stringValue: 'Café' }] },
]
const categories = [{ id: 5, name: 'Comida', type: 'Expense' }, { id: 6, name: 'Ocio', type: 'Expense' }]
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Reglas /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess, toastError]) m.mockReset()
  get.mockImplementation((path: string) => ok(path.includes('preview') ? { count: 3, sample: [{ transactionId: 1, date: '2026-12-20T00:00:00', name: 'Walmart', amount: -10 }] } : path.includes('categories') ? categories : path.includes('merchants') ? [] : rules))
})

describe('Reglas', () => {
  it('lists rules in order with a readable summary', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Editar Super' })).toHaveTextContent('Si Nombre contiene “wal” → categoría Comida')
    expect(screen.getByRole('button', { name: 'Editar Café' })).toHaveTextContent('Monto menor que -3')
    expect(screen.getByRole('button', { name: 'Subir Super' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bajar Café' })).toBeDisabled()
  })

  it('reorders and toggles', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Bajar Super' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/rules/order', { body: { orderedIds: [2, 1] } }))
    await userEvent.click(screen.getByRole('switch', { name: 'Activar Café' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/rules/{id}/enabled', { params: { path: { id: 2 } }, body: { enabled: true } }))
  })

  it('creates a rule with a category condition and a category action', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Regla$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Cines')
    await userEvent.type(screen.getByLabelText('Valor 1'), 'cine')
    await userEvent.selectOptions(screen.getByLabelText('Categoría 1'), '6')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/rules', { body: expect.objectContaining({ name: 'Cines', isEnabled: true, applyToHistorical: true, order: 2, conditions: [{ field: 'Name', operator: 'Contains', value: 'cine' }], actions: [{ actionType: 'SetCategory', categoryId: 6, merchantId: null, stringValue: null }] }) }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Regla creada'))
  })

  it('validates before calling the API and shows the API message when saving fails', async () => {
    put.mockReturnValue(fail('At least one condition is required.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Regla$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un nombre')).toBeInTheDocument()
    expect(screen.getByText('Completa todas las condiciones (el monto debe ser un número)')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('edits keeping the order and enabled state', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Café' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/rules/{id}', { params: { path: { id: 2 } }, body: expect.objectContaining({ id: 2, name: 'Café', isEnabled: false, order: 1, applyToHistorical: false }) }))
  })

  it('asks, then applies one rule and reports how many movements changed', async () => {
    post.mockReturnValue(ok(3))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Aplicar Super ahora' }))
    expect(post).not.toHaveBeenCalled()
    expect(await screen.findByText(/Walmart/)).toBeInTheDocument()
    const dialog = (await screen.findByText('“Super”: cambiarán 3 movimientos')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/rules/{id}/apply', { params: { path: { id: 1 } } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('3 movimientos actualizados'))
  })

  it('asks before applying all rules', async () => {
    post.mockReturnValue(ok(1))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Aplicar todas' }))
    expect(post).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('Las reglas activas: cambiarán 3 movimientos')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/rules/apply'))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('1 movimiento actualizado'))
  })

  it('asks before deleting', async () => {
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Super' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('¿Eliminar esta regla?')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/rules/{id}', { params: { path: { id: 1 } } }))
  })

  it('shows the error when the list cannot load', async () => {
    get.mockImplementation((path: string) => (path.includes('rules') ? fail('No se pudo cargar') : ok([])))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})
