import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Prestamos } from './loans'

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) }) }))

let search = ''
const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => '/prestamos', useSearchParams: () => new URLSearchParams(search) }))
const get = vi.fn()
const post = vi.fn()
const del = vi.fn()
const put = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), DELETE: (...a: unknown[]) => del(...a), PUT: (...a: unknown[]) => put(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const inst = (n: number, over: Record<string, unknown> = {}) => ({ id: n, installmentNumber: n, dueDate: '2099-12-25T00:00:00', expectedAmount: 50, paidAmount: 0, pendingAmount: 50, isPaid: false, isOverdue: false, isPartiallyPaid: false, ...over })
const loan = (over: Record<string, unknown> = {}) => ({
  id: 1, contactName: 'Ana', description: 'Moto', principalAmount: 100, interestRate: 0, numberOfInstallments: 2, firstPaymentDate: '2099-12-25T00:00:00', paymentFrequency: 'Monthly', startDate: '2026-12-01T00:00:00', dueDate: null, status: 'Active', notes: null,
  interestAmount: 0, totalOwed: 100, totalPaid: 50, balance: 50, overpaymentAmount: 0, isOverdue: false, progressPercent: 50, installmentQuota: 50,
  payments: [{ id: 7, loanId: 1, amount: 50, date: '2026-12-10T00:00:00', notes: 'Primer cobro', transactionId: null }], installments: [inst(1, { isPaid: true, paidAmount: 50, pendingAmount: 0 }), inst(2)], ...over,
})
const loans = [loan(), loan({ id: 2, contactName: 'Beto', status: 'PaidOff', balance: 0, totalPaid: 100, progressPercent: 100, payments: [], installments: [] })]

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Prestamos /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess, toastError]) m.mockReset()
  get.mockImplementation(() => ok(loans))
})

describe('Prestamos', () => {
  it('shows what you are owed and the active loans', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Ver préstamo de Ana' })).toBeInTheDocument()
    expect(screen.getAllByText('$50.00').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Ver préstamo de Beto' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Pagados' }))
    expect(screen.getByRole('button', { name: 'Ver préstamo de Beto' })).toBeInTheDocument()
  })

  it('records a collection and rejects more than what is left', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar cobro' }))
    const amount = await screen.findByLabelText('Monto')
    expect(amount).toHaveValue('50.00')
    await userEvent.clear(amount)
    await userEvent.type(amount, '60')
    await userEvent.click(screen.getByRole('button', { name: 'Registrar cobro' }))
    expect(await screen.findByText('Es más de lo que falta por cobrar')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
    await userEvent.clear(amount)
    await userEvent.type(amount, '20')
    await userEvent.click(screen.getByRole('button', { name: 'Registrar cobro' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/loans/payments', { body: expect.objectContaining({ loanId: 1, amount: 20, notes: null, date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T00:00:00$/) }) }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('$20.00 cobrados a Ana'))
  })

  it('shows the API message when the collection fails', async () => {
    post.mockReturnValue(fail('Cannot add payments to a closed loan.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar cobro' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar cobro' }))
    expect(await screen.findByText('No puedes agregar pagos a un préstamo cerrado.')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('creates a loan in installments', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Préstamo$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Carlos')
    await userEvent.type(screen.getByLabelText('Monto'), '300')
    await userEvent.click(screen.getByRole('switch', { name: 'Pagar en cuotas' }))
    await userEvent.type(screen.getByLabelText('Cuotas'), '3')
    await userEvent.type(screen.getByLabelText('Primera cuota'), '2099-01-15')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/loans', { body: expect.objectContaining({ contactName: 'Carlos', principalAmount: 300, interestRate: 0, numberOfInstallments: 3, firstPaymentDate: '2099-01-15T00:00:00', paymentFrequency: 'Monthly' }) }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Préstamo creado'))
  })

  it('validates the new loan before calling the API', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Préstamo$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe a quién le prestas')).toBeInTheDocument()
    expect(screen.getByText('Escribe el monto')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('deletes a collection with Deshacer that restores it', async () => {
    del.mockReturnValue(ok())
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver préstamo de Ana' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar cobro de $50.00' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/loans/payments/{paymentId}', { params: { path: { paymentId: 7 } } }))
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/loans/payments/{paymentId}/restore', { params: { path: { paymentId: 7 } } }))
  })

  it('marks as paid with Deshacer that reopens it', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver préstamo de Ana' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar como pagado' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/loans/{id}/mark-paid-off', { params: { path: { id: 1 } } }))
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/api/v1/loans/{id}/reopen', { params: { path: { id: 1 } } }))
  })

  it('asks before forgiving and before deleting', async () => {
    post.mockReturnValue(ok())
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver préstamo de Ana' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Condonar' }))
    expect(post).not.toHaveBeenCalled()
    let dialog = (await screen.findByText(/¿Condonar lo que falta/)).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Condonar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/loans/{id}/forgive', { params: { path: { id: 1 } }, body: { reason: null } }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ver préstamo de Ana' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    dialog = (await screen.findByText('¿Eliminar este préstamo?')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/loans/{id}', { params: { path: { id: 1 } } }))
  })

  it('reopens a paid loan', async () => {
    post.mockReturnValue(ok())
    wrap()
    await screen.findByRole('button', { name: 'Ver préstamo de Ana' })
    await userEvent.click(screen.getByRole('radio', { name: 'Pagados' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ver préstamo de Beto' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reabrir' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/loans/{id}/reopen', { params: { path: { id: 2 } } }))
  })

  it('shows the error when the list cannot load', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})

describe('Prestamos from the "Cobrar préstamo" action', () => {
  afterEach(() => { search = '' })

  it('opens the payment sheet of the only loan to collect', async () => {
    search = 'cobrar=elegir'
    wrap()
    expect(await screen.findByLabelText('Monto')).toHaveValue('50.00')
  })

  it('asks who is paying when there are several', async () => {
    search = 'cobrar=elegir'
    get.mockImplementation(() => ok([loan(), loan({ id: 3, contactName: 'Carla' })]))
    wrap()
    const sheet = await screen.findByRole('dialog', { name: '¿Quién te paga?' })
    expect(screen.queryByLabelText('Monto')).not.toBeInTheDocument()
    await userEvent.click(within(sheet).getByRole('button', { name: /Carla/ }))
    expect(await screen.findByLabelText('Monto')).toHaveValue('50.00')
  })
})

describe('Prestamos editing', () => {
  it('saves the name and sends amount and plan back exactly as stored', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Ver préstamo de Ana' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    const name = await screen.findByLabelText('Nombre')
    expect(screen.queryByLabelText('Monto')).not.toBeInTheDocument()
    await userEvent.clear(name)
    await userEvent.type(name, 'Ana María')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/loans/{id}', { params: { path: { id: 1 } }, body: expect.objectContaining({ contactName: 'Ana María', principalAmount: 100, interestRate: 0, numberOfInstallments: 2, firstPaymentDate: '2099-12-25T00:00:00', paymentFrequency: 'Monthly', startDate: '2026-12-01T00:00:00', status: 'Active' }) }))
  })
})
