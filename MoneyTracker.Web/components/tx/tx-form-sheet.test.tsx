import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TxFormSheet, type FormRequest } from './tx-form-sheet'

const toastSuccess = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() }) }))

const post = vi.fn()
const put = vi.fn()
const del = vi.fn()
const getMerchants = vi.fn()
const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }) })

const accounts = [{ id: 1, name: 'Banco', currentBalance: 100 }, { id: 2, name: 'Efectivo', currentBalance: 20 }]
const categories = [
  { id: 5, name: 'Comida', type: 'Expense', icon: 'Restaurant' },
  { id: 9, name: 'Salario', type: 'Income', icon: 'WorkOutline' },
  { id: 99, name: 'Sistema', type: 'Expense', isSystem: true },
]
vi.mock('@/lib/api/client', () => ({
  api: {
    GET: (path: string) => (path.includes('accounts') ? ok(accounts) : path.includes('categories') ? ok(categories) : getMerchants()),
    POST: (...a: unknown[]) => post(...a),
    PUT: (...a: unknown[]) => put(...a),
    DELETE: (...a: unknown[]) => del(...a),
  },
}))

const close = vi.fn()
const renderForm = (request: FormRequest = { type: 'expense' }) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TxFormSheet request={request} close={close} /></QueryClientProvider>)

beforeEach(() => { vi.stubGlobal('fetch', () => Promise.resolve(Response.json([]))); post.mockReset(); put.mockReset(); del.mockReset(); close.mockReset(); toastSuccess.mockReset(); getMerchants.mockReset(); getMerchants.mockReturnValue(ok([{ id: 1, name: 'Super' }])); localStorage.clear() })

const fillExpense = async (amount = '9.9') => {
  await userEvent.type(screen.getByLabelText('Monto'), amount)
  await userEvent.click(await screen.findByRole('button', { name: 'Comida' }))
}

describe('TxFormSheet', () => {
  it('shows validation messages and does not call the API', async () => {
    renderForm()
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Escribe un monto')).toBeInTheDocument()
    expect(screen.getByText('Elige una categoría')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('creates an expense with the first account by default and closes', async () => {
    post.mockReturnValue(ok())
    renderForm()
    await fillExpense()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/api/v1/transactions', { body: expect.objectContaining({ amount: 9.9, accountId: 1, categoryId: 5, name: 'Comida', merchantId: null }) })
    expect(toastSuccess).toHaveBeenCalledWith(expect.stringMatching(/Gasto de \$9\.90 guardado/))
  })

  it('registers a pending recurring item through it, not as a loose movement', async () => {
    post.mockReturnValue(ok())
    renderForm({ type: 'expense', recurring: { id: 3, nextDate: '2026-12-05T12:00:00Z' }, prefill: { amount: '12.00', accountId: '1', categoryId: '5', date: '2026-12-05' } })
    expect(screen.queryByRole('button', { name: 'Guardar y otro' })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/api/v1/recurring-transactions/{id}/register', {
      params: { path: { id: 3 } },
      body: expect.objectContaining({ nextDate: '2026-12-05T12:00:00Z', date: '2026-12-05T00:00:00', amount: 12, accountId: 1, categoryId: 5 }),
    })
  })

  it('reuses an existing merchant and creates a new one by name', async () => {
    post.mockReturnValue(ok())
    renderForm()
    await fillExpense()
    await userEvent.type(screen.getByLabelText('Comercio'), 'super')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(post.mock.calls[0]![1].body).toMatchObject({ merchantId: 1 })
  })

  it('creates a missing merchant first, then looks it up for the transaction', async () => {
    post.mockReturnValue(ok())
    renderForm()
    await fillExpense()
    await userEvent.type(screen.getByLabelText('Comercio'), 'Nuevo Lugar')
    expect(screen.getByText(/Se creará el comercio/)).toBeInTheDocument()
    getMerchants.mockReturnValue(ok([{ id: 1, name: 'Super' }, { id: 8, name: 'Nuevo Lugar' }]))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
    expect(post.mock.calls[0]![0]).toBe('/api/v1/merchants')
    expect(post.mock.calls[0]![1]).toEqual({ body: { name: 'Nuevo Lugar' } })
    expect(post.mock.calls[1]![1].body).toMatchObject({ merchantId: 8, name: 'Nuevo Lugar' })
  })

  it('hides system categories and switches the list for income', async () => {
    renderForm()
    expect(await screen.findByRole('button', { name: 'Comida' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sistema' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Ingreso' }))
    expect(screen.getByRole('button', { name: 'Salario' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Comida' })).not.toBeInTheDocument()
  })

  it('creates a transfer between two accounts', async () => {
    post.mockReturnValue(ok())
    renderForm({ type: 'transfer' })
    await userEvent.type(screen.getByLabelText('Monto'), '50')
    await userEvent.click(await screen.findByRole('button', { name: 'Cuenta de destino' }))
    await userEvent.click(await screen.findByRole('button', { name: /Efectivo/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/api/v1/transactions/transfers', { body: expect.objectContaining({ fromAccountId: 1, toAccountId: 2, amount: 50 }) })
  })

  it('picks an account by searching, ignoring accents and case', async () => {
    renderForm()
    await userEvent.click(await screen.findByRole('button', { name: 'Cuenta' }))
    expect(screen.getByRole('searchbox', { name: 'Buscar por nombre o banco' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox'), 'EFECTI')
    expect(screen.queryByRole('button', { name: /Banco/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Efectivo/ }))
    expect(screen.getByRole('button', { name: 'Cuenta' })).toHaveTextContent('Efectivo')
  })

  it('chooses a category from the full list', async () => {
    renderForm()
    await userEvent.click(await screen.findByRole('button', { name: 'Todas las categorías (1)' }))
    await userEvent.type(screen.getByRole('searchbox'), 'com')
    const dialogs = screen.getAllByRole('dialog')
    await userEvent.click(within(dialogs.at(-1)!).getByRole('button', { name: /Comida/ }))
    expect(screen.getAllByRole('button', { name: 'Comida' })[0]).toHaveAttribute('aria-pressed', 'true')
  })

  it('creates a category from the search and leaves it chosen, without saving the movement', async () => {
    post.mockImplementation((_path: string, o: { body: { name: string } }) => { categories.push({ id: 50, name: o.body.name, type: 'Expense', icon: 'Category' }); return ok() })
    renderForm()
    await userEvent.type(await screen.findByLabelText('Monto'), '7')
    await userEvent.click(await screen.findByRole('button', { name: 'Todas las categorías (1)' }))
    await userEvent.type(screen.getByRole('searchbox'), 'Veterinaria')
    await userEvent.click(screen.getByRole('button', { name: 'Crear “Veterinaria”' }))
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Veterinaria')
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre' }), '{Enter}')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Veterinaria' })).toHaveAttribute('aria-pressed', 'true'))
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith('/api/v1/categories', { body: expect.objectContaining({ name: 'Veterinaria', type: 'Expense', parentId: null }) })
    expect(screen.getByLabelText('Monto')).toHaveValue('7')
    categories.pop()
  })

  it('opens prefilled (imported email) and tells the caller once it is saved', async () => {
    post.mockReturnValue(ok())
    const onSaved = vi.fn()
    renderForm({ type: 'expense', prefill: { amount: '12.5', accountId: '2', categoryId: '5', merchant: '', notes: 'Compra', date: '2026-12-20' }, onSaved })
    expect(screen.getByLabelText('Monto')).toHaveValue('12.5')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(post).toHaveBeenCalledWith('/api/v1/transactions', { body: expect.objectContaining({ amount: 12.5, accountId: 2, categoryId: 5, description: 'Compra' }) })
  })

  it('shows the API error and stays open', async () => {
    post.mockReturnValue(fail('The amount must be greater than zero.'))
    renderForm()
    await fillExpense()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El monto debe ser mayor que cero.')
    expect(close).not.toHaveBeenCalled()
  })

  it('asks before discarding changes, but closes straight away when untouched', async () => {
    const { unmount } = renderForm()
    await userEvent.keyboard('{Escape}')
    expect(close).toHaveBeenCalledTimes(1)
    unmount()
    close.mockReset()
    renderForm()
    await userEvent.type(screen.getByLabelText('Monto'), '5')
    await userEvent.keyboard('{Escape}')
    expect(close).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }))
    expect(close).toHaveBeenCalled()
  })

  it('editing sends the category and an undo action restores the original', async () => {
    put.mockReturnValue(ok())
    const tx = { id: 42, name: 'Salario', date: '2026-12-21T08:00:00', amount: 1500, accountId: 1, categoryId: 9, description: '', category: { id: 9, type: 'Income' as const, systemCategoryCode: null }, transactionType: 'Income' as const }
    renderForm({ tx })
    const amount = await screen.findByLabelText('Monto')
    await userEvent.clear(amount)
    await userEvent.type(amount, '1600')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith('/api/v1/transactions/{id}', expect.objectContaining({ params: { path: { id: 42 } }, body: expect.objectContaining({ id: 42, amount: 1600, category: expect.objectContaining({ type: 'Income' }) }) }))
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2))
    expect(put.mock.calls[1]![1].body).toMatchObject({ id: 42, amount: 1500 })
  })

  it('deletes the saved movement, closes, and Deshacer restores the same one', async () => {
    del.mockReturnValue(ok())
    post.mockReturnValue(ok())
    const tx = { id: 42, name: 'Almuerzo', date: '2026-12-21T08:00:00', amount: -8, accountId: 1, categoryId: 5, category: { id: 5, type: 'Expense' as const, systemCategoryCode: null }, transactionType: 'Expense' as const }
    renderForm({ tx })
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(del).toHaveBeenCalledWith('/api/v1/transactions/{id}', { params: { path: { id: 42 } } })
    const undo = toastSuccess.mock.calls[0]![1].action.onClick as () => void
    undo()
    await waitFor(() => expect(post).toHaveBeenCalledWith('/api/v1/transactions/{id}/restore', { params: { path: { id: 42 } } }))
  })

  it('keeps the sheet open and shows the error when deleting fails', async () => {
    del.mockReturnValue(fail('The requested record was not found.'))
    const tx = { id: 42, name: 'Almuerzo', date: '2026-12-21T08:00:00', amount: -8, accountId: 1, categoryId: 5, category: { id: 5, type: 'Expense' as const, systemCategoryCode: null }, transactionType: 'Expense' as const }
    renderForm({ tx })
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalled())
    expect(close).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('suggests the merchant as description, selected, without overwriting a written one', async () => {
    renderForm()
    await userEvent.type(await screen.findByLabelText('Comercio'), 'sup')
    await userEvent.click(await screen.findByRole('button', { name: 'Super' }))
    const title = screen.getByLabelText('Descripción') as HTMLInputElement
    expect(title).toHaveValue('Super')
    expect(title).toHaveFocus()
    expect([title.selectionStart, title.selectionEnd]).toEqual([0, 5])
    await userEvent.keyboard('Cena')
    await userEvent.click(screen.getByLabelText('Comercio'))
    await userEvent.tab()
    expect(title).toHaveValue('Cena')
  })

  it('takes another day as dd/mm/aaaa or from its calendar, and refuses an impossible one', async () => {
    post.mockReturnValue(ok())
    renderForm()
    await fillExpense()
    await userEvent.click(screen.getByRole('button', { name: 'Otra…' }))
    const field = screen.getByLabelText('Otra fecha')
    await userEvent.clear(field)
    await userEvent.type(field, '31/02/2026')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Elige una fecha')).toBeInTheDocument()
    await userEvent.clear(field)
    await userEvent.type(field, '05/03/2026')
    await userEvent.click(screen.getByRole('button', { name: '09/03/2026' }))
    expect(screen.queryByLabelText('Otra fecha')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(post).toHaveBeenCalled())
    expect(post.mock.calls[0]![1].body.date).toBe('2026-03-09T00:00:00')
  })

  it('keeps the note folded under Más opciones until it has something', async () => {
    const { unmount } = renderForm()
    expect(screen.queryByLabelText('Nota')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Más opciones' }))
    await userEvent.click(screen.getByRole('button', { name: '+ Agregar nota' }))
    expect(screen.getByLabelText('Nota')).toHaveFocus()
    unmount()
    renderForm({ type: 'expense', prefill: { notes: 'Compra' } })
    expect(screen.getByLabelText('Nota')).toHaveValue('Compra')
  })

  it('offers the receipt next to the amount and marks only the required fields', async () => {
    renderForm()
    expect(screen.getByRole('button', { name: 'Adjuntar recibo' })).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('(opcional)')
    expect(screen.getAllByText('*')).toHaveLength(3)
  })
})
