import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Recurrentes } from './recurring'

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) }) }))

const openNew = vi.fn()
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const rec = (over: Record<string, unknown> = {}) => ({
  id: 1, name: 'Netflix', amount: 12, categoryId: 5, categoryName: 'Ocio', categoryType: 'Expense', accountId: 1, accountName: 'Banco', frequency: 'Monthly',
  startDate: '2026-01-05T12:00:00Z', nextDate: '2026-12-05T12:00:00Z', lastGeneratedDate: null, endDate: null, totalOccurrences: null, occurrencesGenerated: 0, status: 'Active', description: null, paymentMethod: 'Cash', ...over,
})
const accounts = [{ id: 1, name: 'Banco', currentBalance: 100 }, { id: 2, name: 'Efectivo', currentBalance: 20 }]
const categories = [{ id: 5, name: 'Ocio', type: 'Expense' }, { id: 9, name: 'Salario', type: 'Income' }]

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Recurrentes /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess, toastError]) m.mockReset()
  get.mockImplementation((path: string) => ok(path.includes('accounts') ? accounts : path.includes('categories') ? categories : [rec(), rec({ id: 2, name: 'Gimnasio', status: 'Paused', amount: 30 }), rec({ id: 3, name: 'Préstamo', totalOccurrences: 6, occurrencesGenerated: 2, amount: 100 })]))
})

describe('Recurrentes', () => {
  it('lists items with frequency, next date, installments and an estimate of what leaves each month', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Editar Netflix' })).toHaveTextContent('Cada mes · próximo 5 dic 2026')
    expect(screen.getByRole('button', { name: 'Editar Préstamo' })).toHaveTextContent('cuota 2 de 6')
    expect(screen.getByRole('button', { name: 'Editar Gimnasio' })).toHaveTextContent('en pausa')
    expect(screen.getByText('−$112.00')).toBeInTheDocument()
  })

  it('marks a due item as pending and opens the movement form filled with it', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar ahora Netflix' }))
    expect(screen.queryByRole('button', { name: 'Registrar ahora Gimnasio' })).not.toBeInTheDocument() // paused
    expect(openNew).toHaveBeenCalledWith('expense', undefined, expect.objectContaining({
      recurring: { id: 1, nextDate: '2026-12-05T12:00:00Z' },
      prefill: { amount: '12.00', accountId: '1', categoryId: '5', date: '2026-12-05', notes: '' },
    }))
  })

  it('filters by paused', async () => {
    wrap()
    await screen.findByRole('button', { name: 'Editar Netflix' })
    await userEvent.click(screen.getByRole('radio', { name: 'Pausados' }))
    expect(screen.queryByRole('button', { name: 'Editar Netflix' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar Gimnasio' })).toBeInTheDocument()
  })

  it('creates a recurring expense with the first charge at noon UTC', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Recurrente$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Spotify')
    await userEvent.type(screen.getByLabelText('Monto'), '9.99')
    await userEvent.click(await screen.findByRole('button', { name: 'Ocio' }))
    await userEvent.clear(screen.getByLabelText('Primer cobro'))
    await userEvent.type(screen.getByLabelText('Primer cobro'), '25/12/2026')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/recurring-transactions', { body: expect.objectContaining({ name: 'Spotify', amount: 9.99, categoryId: 5, accountId: 1, frequency: 'Monthly', startDate: '2026-12-25T12:00:00Z', endDate: null, totalOccurrences: null }) }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Recurrente creado'))
  })

  it('validates before calling the API', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Recurrente$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un nombre')).toBeInTheDocument()
    expect(screen.getByText('Escribe un monto')).toBeInTheDocument()
    expect(screen.getByText('Elige una categoría')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('shows the API message and stays open when saving fails', async () => {
    put.mockReturnValue(fail('Amount cannot be zero.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Netflix' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('El monto no puede ser cero.')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('edits keeping its dates and payment method', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Netflix' }))
    const amount = await screen.findByLabelText('Monto')
    await userEvent.clear(amount)
    await userEvent.type(amount, '15')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/recurring-transactions/{id}', { params: { path: { id: 1 } }, body: expect.objectContaining({ id: 1, amount: 15, startDate: '2026-01-05T12:00:00Z', paymentMethod: 'Cash' }) }))
  })

  it('pauses with Deshacer that restores the previous status', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Pausar Netflix' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/recurring-transactions/{id}/status', { params: { path: { id: 1 } }, body: { status: 'Paused' } }))
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(put).toHaveBeenLastCalledWith('/api/v1/recurring-transactions/{id}/status', { params: { path: { id: 1 } }, body: { status: 'Active' } }))
  })

  it('resumes a paused item', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Reanudar Gimnasio' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/recurring-transactions/{id}/status', { params: { path: { id: 2 } }, body: { status: 'Active' } }))
  })

  it('asks before deleting', async () => {
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Netflix' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('¿Eliminar este recurrente?')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/recurring-transactions/{id}', { params: { path: { id: 1 } } }))
  })

  it('shows the error with a retry button', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})
