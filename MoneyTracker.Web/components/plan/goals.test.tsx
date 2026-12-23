import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Metas } from './goals'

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

const goal = (over: Record<string, unknown> = {}) => ({
  id: 1, name: 'Viaje', targetAmount: 1000, currentAmount: 250, targetDate: '2026-12-31T00:00:00', color: '#6366f1', notes: null,
  contributionReminderDay: 5, contributionReminderAmount: 20, isCompleted: false, progressPercent: 25, amountRemaining: 750, daysRemaining: 10, isOverdue: false, monthlyPaceNeeded: 150,
  contributions: [{ id: 7, goalId: 1, amount: 250, date: '2026-12-01T00:00:00', notes: 'Primer aporte' }], ...over,
})
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Metas /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess, toastError]) m.mockReset()
  get.mockImplementation(() => ok([goal(), goal({ id: 2, name: 'Auto', isCompleted: true, currentAmount: 5000, targetAmount: 5000, progressPercent: 100, contributions: [] })]))
})

describe('Metas', () => {
  it('shows open goals by default and completed ones on their tab', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Ver meta Viaje' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ver meta Auto' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Completadas' }))
    expect(screen.getByRole('button', { name: 'Ver meta Auto' })).toBeInTheDocument()
  })

  it('creates a goal with the date as typed', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Meta$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Casa')
    await userEvent.type(screen.getByLabelText('Monto'), '5000')
    await userEvent.type(screen.getByLabelText('Fecha límite'), '30/06/2027')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/goals', { body: expect.objectContaining({ name: 'Casa', targetAmount: 5000, targetDate: '2027-06-30T00:00:00', notes: null }) }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Meta creada'))
  })

  it('validates before calling the API', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Meta$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un nombre')).toBeInTheDocument()
    expect(screen.getByText('Escribe el monto a juntar')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('keeps the form open with the API message when saving fails', async () => {
    post.mockReturnValue(fail('Target amount must be greater than zero.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Meta$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Casa')
    await userEvent.type(screen.getByLabelText('Monto'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('La meta debe ser mayor que cero.')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('adds a contribution straight from the card', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Aportar' }))
    const amount = await screen.findByLabelText('Monto')
    expect(amount).toHaveValue('20.00') // the reminder amount is offered
    await userEvent.clear(amount)
    await userEvent.type(amount, '40')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/goals/contributions', { body: expect.objectContaining({ goalId: 1, amount: 40, notes: null, date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T00:00:00$/) }) }))
  })

  it('moves the money first when asked to, then records the contribution', async () => {
    post.mockReturnValue(ok())
    get.mockImplementation((path: string) => ok(path.endsWith('accounts') ? [{ id: 1, name: 'Banco', currentBalance: 100 }, { id: 2, name: 'Alcancía', currentBalance: 0 }] : [goal()]))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Aportar' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mover el dinero entre mis cuentas' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText(/Elige de qué cuenta sale/)).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sale de' }))
    await userEvent.click(await screen.findByRole('button', { name: /Banco/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Se guarda en' }))
    await userEvent.click(await screen.findByRole('button', { name: /Alcancía/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
    expect(post.mock.calls[0]).toEqual(['/api/v1/transactions/transfers', { body: expect.objectContaining({ fromAccountId: 1, toAccountId: 2, amount: 20 }) }])
    expect(post.mock.calls[1]![0]).toBe('/api/v1/goals/contributions')
  })

  it('edits a contribution from the detail and returns to it', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver meta Viaje' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Editar aporte de $250.00' }))
    const amount = await screen.findByLabelText('Monto')
    await userEvent.clear(amount)
    await userEvent.type(amount, '300')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/goals/contributions/{contributionId}', { params: { path: { contributionId: 7 } }, body: expect.objectContaining({ id: 7, amount: 300, goalId: 1 }) }))
    expect(await screen.findByRole('heading', { name: 'Viaje' })).toBeInTheDocument()
  })

  it('keeps reminders when editing a goal', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver meta Viaje' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Editar meta' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/goals/{id}', { params: { path: { id: 1 } }, body: expect.objectContaining({ id: 1, name: 'Viaje', contributionReminderDay: 5, contributionReminderAmount: 20 }) }))
  })

  it('completes a goal and Deshacer toggles it back', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver meta Viaje' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar como completada' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/goals/{id}/toggle-completed', { params: { path: { id: 1 } } }))
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
  })

  it('asks before deleting a goal', async () => {
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver meta Viaje' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = await screen.findByText('¿Eliminar esta meta?')
    await userEvent.click(within(dialog.closest('[role="dialog"]') as HTMLElement).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/goals/{id}', { params: { path: { id: 1 } } }))
  })

  it('shows the error with a retry button', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})
