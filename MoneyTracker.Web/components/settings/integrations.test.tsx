import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Integraciones } from './integrations'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))
const openNew = vi.fn()
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const res = (body: unknown) => Promise.resolve({ response: new Response(body === undefined ? null : JSON.stringify(body), { status: 200 }), data: body })
const connection = { id: 1, email: 'yo@correo.com', lastSyncAtUtc: '2026-12-20T10:00:00Z', autoSyncEnabled: true, syncIntervalMinutes: 30 }
const pending = [{ id: 5, from: 'avisos@banco.com', subject: 'Compra aprobada', receivedAtUtc: '2026-12-20T14:00:00Z', bodyText: '', amount: 12.5, provider: 'BAC' }]

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Integraciones /></QueryClientProvider>)

function route(conn: unknown) {
  get.mockImplementation((path: string) => (path.endsWith('/connection') ? res(conn) : path.endsWith('/pending') ? res(pending) : res({ url: 'https://accounts.google.com/o/oauth2/auth?x=1' })))
}

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess, openNew]) m.mockReset()
})

describe('Integraciones', () => {
  it('offers to connect when there is no connection (empty body)', async () => {
    route(undefined)
    wrap()
    expect(await screen.findByRole('button', { name: 'Conectar Gmail' })).toBeInTheDocument()
  })

  it('shows the connected account and its pending emails', async () => {
    route(connection)
    wrap()
    expect(await screen.findByText('yo@correo.com')).toBeInTheDocument()
    expect(await screen.findByText('Compra aprobada')).toBeInTheDocument()
    expect(screen.getByText('$12.50')).toBeInTheDocument()
  })

  it('syncs now and reports the new emails', async () => {
    route(connection)
    post.mockReturnValue(res(2))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Revisar ahora' }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('2 correos nuevos'))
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
    expect(preset.prefill).toMatchObject({ amount: '12.5', merchant: 'Super', date: '2026-12-20', accountId: '2', categoryId: '4' })
    preset.onSaved()
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/email-import/items/{id}/imported', { params: { path: { id: 5 } } }))
  })

  it('dismisses an email', async () => {
    route(connection)
    post.mockReturnValue(Promise.resolve({ response: new Response(null, { status: 204 }) }))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/email-import/items/{id}/dismiss', { params: { path: { id: 5 } } }))
  })
})

describe('Integraciones remitentes', () => {
  const rules = [{ id: 3, senderPattern: 'avisos@banco.com', bankLabel: 'Banco Azul', subjectIncludeKeywords: null, subjectExcludeKeywords: null, defaultAccountId: null, isActive: true }]
  const routeWithRules = () => get.mockImplementation((path: string) => (path.endsWith('/connection') ? res(connection) : path.endsWith('/pending') ? res([]) : path.endsWith('/rules') ? res(rules) : path.endsWith('/accounts') ? res([]) : res({})))

  it('lists the watched banks and saves a new sender', async () => {
    routeWithRules()
    put.mockReturnValue(Promise.resolve({ response: new Response(null, { status: 204 }) }))
    wrap()
    expect(await screen.findByText('Banco Azul')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Remitente/ }))
    await userEvent.type(await screen.findByLabelText('Banco'), 'BAC')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe el correo o dominio del remitente.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Remitente'), 'avisos@bac.com')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/email-import/rules', { body: expect.objectContaining({ id: 0, bankLabel: 'BAC', senderPattern: 'avisos@bac.com', isActive: true }) }))
  })

  it('deletes a sender after confirming', async () => {
    routeWithRules()
    del.mockReturnValue(Promise.resolve({ response: new Response(null, { status: 204 }) }))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Banco Azul' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar', hidden: false }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/email-import/rules/{id}', { params: { path: { id: 3 } } }))
  })
})
