import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationsSheet } from './notifications-sheet'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

const get = vi.fn()
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a) } }))
const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })

const items = [
  { id: 1, title: 'Cuota de Juan', message: 'Vence mañana', type: 'LoanReminder', isRead: false, link: '/loans', createdAt: '2026-12-21T10:00:00Z' },
  { id: 2, title: 'Corte de Visa', message: 'Corte el día 15', type: 'CreditCardCut', isRead: true, link: null, createdAt: '2026-12-20T10:00:00Z' },
]
const wrap = (open = true) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NotificationsSheet open={open} onOpenChange={() => {}} /></QueryClientProvider>)

beforeEach(() => { for (const m of [get, post, push]) m.mockReset() })

describe('NotificationsSheet', () => {
  it('lists notifications with the unread ones marked', async () => {
    get.mockReturnValue(ok(items))
    wrap()
    expect(await screen.findByText('Cuota de Juan')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Sin leer')).toHaveLength(1)
    expect(screen.getByText('Corte el día 15')).toBeInTheDocument()
  })

  it('marks as read and goes to the screen the notification points to', async () => {
    get.mockReturnValue(ok(items))
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Cobrar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/notifications/{id}/read', { params: { path: { id: 1 } } }))
    expect(push).toHaveBeenCalledWith('/prestamos')
  })

  it('marks everything as read', async () => {
    get.mockReturnValue(ok(items))
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Marcar todas como leídas' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/notifications/read-all'))
  })

  it('says everything is up to date when there is nothing', async () => {
    get.mockReturnValue(ok([]))
    wrap()
    expect(await screen.findByText('Todo al día')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marcar todas como leídas' })).not.toBeInTheDocument()
  })
})

describe('NotificationsSheet translated texts', () => {
  it('shows the job-written English notifications in Spanish with their own action', async () => {
    get.mockReturnValue(ok([{ id: 7, title: 'Loan payment due in 1 day(s)', message: 'Installment #2 for Juan ($50.00) is due on Dec 22, 2026.', type: 'LoanReminder', isRead: false, link: '/loans', createdAt: '2026-12-21T10:00:00Z' }]))
    wrap()
    expect(await screen.findByText('Cuota de Juan · mañana')).toBeInTheDocument()
    expect(screen.getByText('$50.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cobrar' })).toBeInTheDocument()
  })
})

describe('NotificationsSheet with nothing new', () => {
  it('does not say all is well while a loan is overdue', async () => {
    get.mockImplementation((path: string) => ok(path === '/api/v1/loans' ? [{ id: 1, status: 'Active', isOverdue: true }] : path === '/api/v1/notifications' ? [] : path.includes('calendar') ? {} : []))
    wrap()
    expect(await screen.findByText(/hay 1 pago o cobro en los próximos 3 días/)).toBeInTheDocument()
    expect(screen.queryByText('Todo al día')).not.toBeInTheDocument()
  })
})
