import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Comercios } from './merchants'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })
const merchants = [{ id: 1, name: 'Walmart', isHidden: false, transactionCount: 5 }, { id: 2, name: 'Amazon', isHidden: true, transactionCount: 0 }]
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Comercios /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess]) m.mockReset()
  get.mockImplementation(() => ok(merchants))
})

describe('Comercios', () => {
  it('lists merchants with counts and filters by search', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Editar Walmart' })).toHaveTextContent('5 movimientos')
    expect(screen.getByRole('button', { name: 'Editar Amazon' })).toHaveTextContent('Oculto')
    await userEvent.type(screen.getByLabelText('Buscar comercio'), 'wal')
    expect(screen.queryByRole('button', { name: 'Editar Amazon' })).not.toBeInTheDocument()
  })

  it('creates a merchant and validates the name', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Comercio$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un nombre')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
    await userEvent.type(screen.getByLabelText('Nombre'), 'Target')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/merchants', { body: { name: 'Target', isHidden: false } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Comercio creado'))
  })

  it('shows the translated API message for a repeated name', async () => {
    put.mockReturnValue(fail('A merchant with this name already exists.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Walmart' }))
    const name = await screen.findByLabelText('Nombre')
    await userEvent.clear(name)
    await userEvent.type(name, 'Amazon')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ya existe un comercio con ese nombre.')).toBeInTheDocument()
  })

  it('hides a merchant', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Walmart' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ocultar de las listas' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/merchants/{id}/hidden', { params: { path: { id: 1 } }, body: { isHidden: true } }))
  })

  it('asks before deleting', async () => {
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Walmart' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('¿Eliminar este comercio?')).closest('[role="dialog"]') as HTMLElement
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/merchants/{id}', { params: { path: { id: 1 } } }))
  })
})
