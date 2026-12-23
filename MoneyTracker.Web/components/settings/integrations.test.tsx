import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Integraciones } from './integrations'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))
const openNew = vi.fn()
const profile = vi.hoisted(() => ({ features: ['email_import'] }))
vi.mock('@/lib/api/use-profile', () => ({ useProfile: () => ({ data: profile, isPending: false, isError: false }) }))
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

// Like openapi-fetch, the body is consumed before the caller sees the response (reading it again throws).
const res = async (body: unknown) => {
  const response = new Response(body === undefined ? null : JSON.stringify(body), { status: 200 })
  await response.text()
  return { response, data: body }
}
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
  it('only lets someone without the feature disconnect', async () => {
    profile.features = []
    route(connection)
    wrap()
    expect(await screen.findByRole('button', { name: 'Desconectar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Revisar ahora' })).not.toBeInTheDocument()
    profile.features = ['email_import']
  })

  it('offers to connect when there is no connection (empty body)', async () => {
    route(undefined)
    wrap()
    expect(await screen.findByRole('button', { name: 'Conectar Gmail' })).toBeInTheDocument()
  })

  it('shows the connected account and points to Movimientos for the pending emails', async () => {
    route(connection)
    wrap()
    expect(await screen.findByText('yo@correo.com')).toBeInTheDocument()
    expect(screen.getByText('Conectada')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: '1 correo espera tu revisión en Movimientos' })).toHaveAttribute('href', '/movimientos')
  })

  it('syncs now and reports the new emails', async () => {
    route(connection)
    post.mockReturnValue(res(2))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Revisar ahora' }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('2 correos nuevos'))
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
