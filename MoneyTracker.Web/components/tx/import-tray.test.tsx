import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ImportTray } from './import-tray'

const { toast, openNew } = vi.hoisted(() => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }), openNew: vi.fn() }))
vi.mock('sonner', () => ({ toast }))
const profile = vi.hoisted(() => ({ features: ['email_import'] }))
vi.mock('@/lib/api/use-profile', () => ({ useHasFeature: (f: string) => profile.features.includes(f) }))
vi.mock('./tx-form-context', () => ({ useTxForm: () => ({ openNew }) }))

const get = vi.fn()
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a) } }))

// Like openapi-fetch, the body is consumed before the caller sees the response (reading it again throws).
const res = async (body: unknown) => {
  const response = new Response(body === undefined ? null : JSON.stringify(body), { status: 200 })
  await response.text()
  return { response, data: body }
}
const connection = { id: 1, email: 'yo@correo.com', lastSyncAtUtc: null, autoSyncEnabled: true, syncIntervalMinutes: 30 }
const pending = [{ id: 5, from: 'avisos@banco.com', subject: 'Compra aprobada', receivedAtUtc: '2026-12-20T14:00:00Z', bodyText: 'Compra en Super por $12.50', amount: 12.5, provider: 'BAC' }]

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ImportTray invite /></QueryClientProvider>)
const route = (conn: unknown, items: unknown = pending) =>
  get.mockImplementation((path: string) => (path.endsWith('/connection') ? res(conn) : path.endsWith('/pending') ? res(items) : path.endsWith('/accounts') ? res([]) : res({})))

beforeEach(() => { for (const m of [get, post, openNew, toast, toast.success, toast.error]) m.mockReset() })

describe('ImportTray', () => {
  it('stays out of the way without the feature', () => {
    profile.features = []
    const { container } = wrap()
    expect(container).toBeEmptyDOMElement()
    expect(get).not.toHaveBeenCalled()
    profile.features = ['email_import']
  })

  it('invites to connect Gmail when there is no connection', async () => {
    route(undefined)
    wrap()
    expect(await screen.findByText('Importa tus compras automáticamente')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/configuracion/integraciones')
  })

  it('lists the emails waiting for review', async () => {
    route(connection)
    wrap()
    expect(await screen.findByText('1 correo por revisar')).toBeInTheDocument()
    expect(screen.getByText('Compra aprobada')).toBeInTheDocument()
    expect(screen.getByText('−$12.50')).toBeInTheDocument()
  })

  it('lets you look for new emails when nothing is pending', async () => {
    route(connection, [])
    post.mockImplementation(() => res(2))
    wrap()
    expect(await screen.findByText('Sin correos pendientes')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Revisar ahora' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('2 correos nuevos'))
    expect(post).toHaveBeenCalledWith('/api/v1/email-import/sync')
  })

  it('opens the movement form prefilled and marks the email imported once saved', async () => {
    route(connection)
    post.mockImplementation((path: string) => (path.endsWith('review-suggestions')
      ? res([{ emailImportItemId: 5, items: [{ type: 'Expense', amount: -12.5, dateLocal: '2026-12-20T14:30:00', merchant: 'Super', description: '', suggestedAccountId: 2, suggestedCategoryId: 4, provider: 'BAC' }] }])
      : Promise.resolve({ response: new Response(null, { status: 204 }) })))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Importar' }))
    await waitFor(() => expect(openNew).toHaveBeenCalled())
    const [type, , preset] = openNew.mock.calls[0]!
    expect(type).toBe('expense')
    expect(preset.askAccount).toBe(true)
    expect(preset.prefill).toMatchObject({ amount: '12.5', merchant: 'Super', date: '2026-12-20', accountId: '2', categoryId: '4' })
    preset.onSaved()
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/email-import/items/{id}/imported', { params: { path: { id: 5 } } }))
  })

  it('opens an email to show what was read and its text', async () => {
    route(connection)
    post.mockImplementation(() => res([{ emailImportItemId: 5, items: [{ type: 'Transfer', amount: 500, dateLocal: '2026-12-24T10:00:00', merchant: '', description: 'A cuenta de ahorro', suggestedAccountId: null, suggestedDestinationAccountId: null, accountHint: '', destinationAccountHint: '0574', confidence: 0.9, suggestedCategoryId: null, provider: 'MultiMoney' }] }]))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Compra aprobada/ }))
    expect(await screen.findByText('Sin identificar (termina en 0574)')).toBeInTheDocument()
    expect(screen.getByText('90 %')).toBeInTheDocument()
    expect(screen.getByText('Compra en Super por $12.50')).toBeInTheDocument()
  })

  it('dismisses an email', async () => {
    route(connection)
    post.mockReturnValue(Promise.resolve({ response: new Response(null, { status: 204 }) }))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/email-import/items/{id}/dismiss', { params: { path: { id: 5 } } }))
  })
})
