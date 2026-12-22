import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Categorias } from './categories'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))

const get = vi.fn()
const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a), PUT: (...a: unknown[]) => put(...a), DELETE: (...a: unknown[]) => del(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const tree = [
  { id: 1, name: 'Comida', type: 'Expense', icon: 'Restaurant', color: '#0d9488', transactionCount: 4, isSystem: false, isHidden: false, children: [{ id: 4, name: 'Super', type: 'Expense', parentId: 1, icon: 'LocalGroceryStore', color: null, transactionCount: 3, isSystem: false, isHidden: true }] },
  { id: 2, name: 'Ocio', type: 'Expense', icon: 'Movie', color: null, transactionCount: 0, isSystem: false, isHidden: false, isPossibleDuplicate: true, children: [] },
  { id: 3, name: 'Sin categoría', type: 'Expense', icon: 'Category', color: null, transactionCount: 9, isSystem: true, isHidden: false, children: [] },
  { id: 5, name: 'Salario', type: 'Income', icon: 'WorkOutline', color: null, transactionCount: 1, isSystem: false, isHidden: false, children: [] },
]
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Categorias /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, post, put, del, toastSuccess]) m.mockReset()
  get.mockImplementation(() => ok(tree))
})

describe('Categorias', () => {
  it('lists parents with their children, flags and counts, per kind', async () => {
    wrap()
    expect(await screen.findByRole('button', { name: 'Editar Comida' })).toHaveTextContent('4 movimientos')
    expect(screen.getByRole('button', { name: 'Editar Super' })).toHaveTextContent('Oculta')
    expect(screen.getByRole('button', { name: 'Editar Ocio' })).toHaveTextContent('Posible duplicada')
    expect(screen.getByRole('button', { name: 'Editar Sin categoría' })).toHaveTextContent('Sistema')
    expect(screen.queryByRole('button', { name: 'Editar Salario' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Ingresos' }))
    expect(screen.getByRole('button', { name: 'Editar Salario' })).toBeInTheDocument()
  })

  it('creates a subcategory with the chosen parent, icon and color', async () => {
    post.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Categoría$/ }))
    await userEvent.type(await screen.findByLabelText('Nombre'), 'Cine')
    await userEvent.selectOptions(screen.getByLabelText('Dentro de'), '2')
    await userEvent.click(screen.getByRole('button', { name: 'Ícono Movie' }))
    await userEvent.click(screen.getByRole('button', { name: 'Color #db2777' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/categories', { body: { name: 'Cine', parentId: 2, type: 'Expense', icon: 'Movie', color: '#db2777', isHidden: false } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Categoría creada'))
  })

  it('validates the name and shows the API message when it is repeated', async () => {
    post.mockReturnValue(fail('A record with the same name already exists.'))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: /Categoría$/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un nombre')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
    await userEvent.type(screen.getByLabelText('Nombre'), 'Ocio')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ya existe un registro con ese nombre.')).toBeInTheDocument()
  })

  it('edits keeping the kind', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Ocio' }))
    const name = await screen.findByLabelText('Nombre')
    await userEvent.clear(name)
    await userEvent.type(name, 'Entretenimiento')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/categories/{id}', { params: { path: { id: 2 } }, body: expect.objectContaining({ id: 2, name: 'Entretenimiento', type: 'Expense', parentId: null }) }))
  })

  it('keeps a hidden category hidden when it is edited', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Super' }))
    const name = await screen.findByLabelText('Nombre')
    await userEvent.type(name, ' 2')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/categories/{id}', { params: { path: { id: 4 } }, body: expect.objectContaining({ id: 4, name: 'Super 2', isHidden: true }) }))
  })

  it('hides and shows a category', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Ocio' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ocultar de las listas' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/categories/{id}/hidden', { params: { path: { id: 2 } }, body: { isHidden: true } }))
  })

  it('only lets a system category be hidden', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Sin categoría' }))
    expect(await screen.findByText(/categoría del sistema/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ocultar de las listas' })).toBeInTheDocument()
  })

  it('asks before deleting and warns about the movements', async () => {
    del.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Comida' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = (await screen.findByText('¿Eliminar esta categoría?')).closest('[role="dialog"]') as HTMLElement
    expect(within(dialog).getByText(/Tiene 4 movimientos/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/categories/{id}', { params: { path: { id: 1 } } }))
  })

  it('shows the error when the list cannot load', async () => {
    get.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})

describe('Categorias with the real API shape', () => {
  it('lists a child once even though the API also returns it as a top-level row (no duplicate React keys)', async () => {
    const child = { id: 4, name: 'Super', type: 'Expense', parentId: 1, icon: 'Restaurant', color: null, transactionCount: 1, isSystem: false, isHidden: false, children: [] }
    const parent = { id: 1, name: 'Comida', type: 'Expense', icon: 'Restaurant', color: null, transactionCount: 4, isSystem: false, isHidden: false, children: [child] }
    get.mockImplementation(() => ok([parent, child]))
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    wrap()
    await screen.findByRole('button', { name: 'Editar Comida' })
    expect(screen.getAllByRole('button', { name: 'Editar Super' })).toHaveLength(1)
    expect(errors.mock.calls.filter(c => String(c[0]).includes('same key'))).toHaveLength(0)
    errors.mockRestore()
  })
})
