import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Calendario } from './calendar'

vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew: vi.fn(), openDetail: vi.fn() }) }))

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const events = {
  '15': [
    { type: 'Recurring', title: 'Netflix', subtitle: 'Monthly · Banco', amount: 12, color: null, entityId: 3, navigationUrl: '/recurring' },
    { type: 'Reminder', title: 'Llevar factura', subtitle: 'Oficina', amount: null, color: '#7c3aed', entityId: 9, navigationUrl: null },
  ],
  '20': [{ type: 'LoanInstallment', title: 'Ana', subtitle: 'Installment #2', amount: 50, color: null, entityId: 1, navigationUrl: '/loans' }],
}
const reminders = [{ id: 9, title: 'Llevar factura', date: '2026-12-15T12:00:00Z', notes: 'Oficina', color: '#7c3aed', isRecurring: false, recurrenceFrequency: null, recurrenceEndDate: null }]

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Calendario /></QueryClientProvider>)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 10) })
  for (const m of [get, post, put, del, toastSuccess]) m.mockReset()
  post.mockReturnValue(ok({ transactions: [] }))
  get.mockImplementation((path: string) => ok(path.endsWith('events') ? events : path.endsWith('day-totals') ? { '15': { income: 0, expense: 12 } } : reminders))
})
afterEach(() => vi.useRealTimers())

describe('Calendario', () => {
  it('shows the month with the events of today and the day totals', async () => {
    wrap()
    expect(await screen.findByText('Diciembre de 2026')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /^15 de diciembre de 2026, 2 eventos$/ })).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByText('Netflix')).toBeInTheDocument()
    expect(screen.getByText(/Cada mes · Banco/)).toBeInTheDocument()
    expect(screen.getByText('−$12.00')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Netflix/ })).toHaveAttribute('href', '/planear/recurrentes')
  })

  it('lists what happened that day and marks what is already paid', async () => {
    get.mockImplementation((path: string) => ok(path.endsWith('events') ? { '15': [{ type: 'CreditDue', title: 'Amex', subtitle: 'Paid', amount: null, color: '#111', entityId: 1, navigationUrl: '/accounts/1', status: 'Paid' }] } : path.endsWith('day-totals') ? {} : []))
    post.mockReturnValue(ok({ transactions: [{ id: 4, name: 'Gasolina', date: '2026-12-15T09:00:00', amount: -20, category: { name: 'Auto', type: 'Expense' }, account: { name: 'Banco' } }] }))
    wrap()
    expect(await screen.findByText('Pagado ✓')).toBeInTheDocument()
    expect(await screen.findByText('Gasolina')).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/api/v1/transactions/search', { body: expect.objectContaining({ timePeriod: 'Custom', fromDate: '2026-12-15', toDate: '2026-12-15' }) })
  })

  it('selects another day and goes to the next month', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /^20 de diciembre/ }))
    expect(await screen.findByText('Ana')).toBeInTheDocument()
    expect(screen.getByText(/Cuota 2/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(await screen.findByText('Enero de 2027')).toBeInTheDocument()
    await waitFor(() => expect(get).toHaveBeenCalledWith('/api/v1/calendar/events', { params: { query: { year: 2027, month: 1 } } }))
  })

  it('creates a reminder on the selected day with the date at noon UTC', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Recordatorio$/ }))
    expect(await screen.findByLabelText('Fecha')).toHaveValue('15/12/2026')
    await userEvent.type(screen.getByLabelText('Título'), 'Pagar renta')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/calendar/reminders', { body: expect.objectContaining({ title: 'Pagar renta', date: '2026-12-15T12:00:00Z', isRecurring: false, recurrenceFrequency: null, recurrenceEndDate: null }) }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Recordatorio creado'))
  })

  it('validates and shows the API message when saving fails', async () => {
    post.mockImplementation((path: string) => (path.endsWith('search') ? ok({ transactions: [] }) : fail('Algo falló en el servidor')))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Recordatorio$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un título')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalledWith('/api/v1/calendar/reminders', expect.anything())
    await userEvent.type(screen.getByLabelText('Título'), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Algo falló en el servidor')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('edits a reminder and deletes it after confirming', async () => {
    put.mockReturnValue(ok())
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar recordatorio Llevar factura' }))
    const title = await screen.findByLabelText('Título')
    expect(title).toHaveValue('Llevar factura')
    await userEvent.clear(title)
    await userEvent.type(title, 'Entregar factura')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/calendar/reminders/{id}', { params: { path: { id: 9 } }, body: expect.objectContaining({ id: 9, title: 'Entregar factura', date: '2026-12-15T12:00:00Z' }) }))
    await userEvent.click(await screen.findByRole('button', { name: 'Editar recordatorio Llevar factura' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('¿Eliminar este recordatorio?')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/calendar/reminders/{id}', { params: { path: { id: 9 } } }))
  })

  it('shows the error with retry when events cannot load', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})

describe('Calendario legend', () => {
  it('hides an event type from the day list when its legend chip is turned off', async () => {
    wrap()
    expect(await screen.findByText('Netflix')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Recurrente' }))
    expect(screen.queryByText('Netflix')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^15 de diciembre de 2026, 1 evento$/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Recurrente' }))
    expect(screen.getByText('Netflix')).toBeInTheDocument()
  })
})
