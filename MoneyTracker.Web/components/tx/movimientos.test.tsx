import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Movimientos } from './movimientos'

vi.mock('./tx-form-context', () => ({ useTxForm: () => ({ openEdit: vi.fn(), openNew: vi.fn(), openDetail: vi.fn() }) }))
const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => '/movimientos', useSearchParams: () => new URLSearchParams('kind=expense') }))

const search = vi.fn()
const del = vi.fn()
const put = vi.fn()
vi.mock('@/lib/api/client', () => ({
  api: {
    GET: (path: string) => Promise.resolve({ response: new Response(null, { status: 200 }), data: path.endsWith('accounts') ? [{ id: 1, name: 'Banco' }] : [{ id: 9, name: 'Comida', type: 'Expense' }] }),
    POST: (...a: unknown[]) => search(...a),
    DELETE: (...a: unknown[]) => del(...a),
    PUT: (...a: unknown[]) => put(...a),
  },
}))

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Movimientos /></QueryClientProvider>)
const ok = (data: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })

beforeEach(() => { search.mockReset(); del.mockReset(); put.mockReset(); replace.mockReset() })

describe('Movimientos', () => {
  it('sends URL filters to the API and shows API totals and grouped rows', async () => {
    search.mockReturnValue(ok({
      totalIncome: 100, totalExpense: -40.5, balance: 59.5, totalCount: 1,
      transactions: [{ id: 1, name: 'Almuerzo', merchantName: 'Pupusería', date: '2026-12-20T13:00:00', amount: -8.25, category: { name: 'Comida', type: 'Expense' }, account: { name: 'Banco' } }],
    }))
    wrap()
    expect(await screen.findByText('Pupusería')).toBeInTheDocument()
    expect(search).toHaveBeenCalledWith('/api/v1/transactions/search', { body: expect.objectContaining({ timePeriod: 'ThisMonth', types: ['Expense'] }) })
    const text = (el: HTMLElement) => el.textContent?.replace(/ /g, ' ')
    expect(text(screen.getByText('Ingresos', { selector: 'div' }).parentElement!)).toContain('$100.00')
    expect(text(screen.getByText('Gastos', { selector: 'div' }).parentElement!)).toContain('−$40.50')
    const day = screen.getByRole('region', { name: /./ })
    expect(within(day).getAllByText((_, el) => el?.textContent === '−$8.25' && !el.children.length)).toHaveLength(2) // the day total and the row
  })

  it('shows an empty state', async () => {
    search.mockReturnValue(ok({ transactions: [], totalCount: 0 }))
    wrap()
    expect(await screen.findByText('No hay movimientos con estos filtros.')).toBeInTheDocument()
  })

  it('offers to clear the filters when they hide everything', async () => {
    search.mockReturnValue(ok({ transactions: [], totalCount: 0 }))
    wrap()
    expect(await screen.findByText('Sin resultados')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(replace).toHaveBeenCalledWith('/movimientos', { scroll: false })
    expect(screen.getByRole('button', { name: 'Limpiar' })).toBeInTheDocument()
  })

  it('shows the API error with a retry button', async () => {
    search.mockReturnValue(Promise.resolve({ response: Response.json({ detail: 'Falló la búsqueda' }, { status: 400 }) }))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('Falló la búsqueda')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('paints 50 rows at a time, in whole days, and the rest on demand', async () => {
    const row = (id: number) => ({ id, name: `Gasto ${id}`, date: `2026-12-${id <= 30 ? 20 : id <= 60 ? 19 : 18}T13:00:00`, amount: -1, category: { name: 'Comida', type: 'Expense' }, transactionType: 'Expense' })
    search.mockReturnValue(ok({ transactions: Array.from({ length: 70 }, (_, i) => row(i + 1)) }))
    wrap()
    const more = await screen.findByRole('button', { name: 'Ver más (10)' })
    expect(screen.getAllByRole('button', { name: /Gasto \d/ })).toHaveLength(60)
    await userEvent.click(more)
    expect(screen.getAllByRole('button', { name: /Gasto \d/ })).toHaveLength(70)
    expect(screen.queryByRole('button', { name: /Ver más/ })).not.toBeInTheDocument()
  })

  describe('select several', () => {
    const exp = (id: number, name: string) => ({ id, name, date: '2026-12-20T13:00:00', amount: -5, category: { name: 'Comida', type: 'Expense' }, transactionType: 'Expense' })
    const leg = (id: number, pair: number, amount: number) => ({ id, name: 'Traspaso', date: '2026-12-20T13:00:00', amount, transferPairId: pair, category: { name: 'Transfer', type: 'Transfer' }, transactionType: 'Transfer' })

    it('adds up only what is selected, leaving transfers out', async () => {
      search.mockReturnValue(ok({ totalExpense: 15, totalIncome: 0, balance: -15, transactions: [exp(1, 'Uno'), exp(2, 'Dos'), exp(3, 'Tres'), leg(4, 5, -9), leg(5, 4, 9)] }))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      const totals = screen.getByRole('group', { name: 'Totales de lo seleccionado' })
      expect(totals).toHaveTextContent('$0.00')
      await userEvent.click(screen.getByRole('button', { name: /Uno/ }))
      await userEvent.click(screen.getByRole('button', { name: /Dos/ }))
      await userEvent.click(screen.getByRole('button', { name: /Traspaso|Transferencia/ }))
      expect(totals).toHaveTextContent('−$10.00')
      expect(totals).toHaveTextContent('1 transferencia no suma')
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
      expect(screen.queryByRole('group', { name: 'Totales de lo seleccionado' })).not.toBeInTheDocument()
    })

    it('deletes every selected movement', async () => {
      search.mockReturnValue(ok({ transactions: [exp(1, 'Uno'), exp(2, 'Dos'), exp(3, 'Tres')] }))
      del.mockReturnValue(ok(undefined))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      await userEvent.click(screen.getByRole('button', { name: /Uno/ }))
      await userEvent.click(screen.getByRole('button', { name: /Tres/ }))
      expect(screen.getByText('2 seleccionados')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Duplicar' })).toBeDisabled()
      await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
      await waitFor(() => expect(del).toHaveBeenCalledTimes(2))
      expect(del).toHaveBeenCalledWith('/api/v1/transactions/{id}', { params: { path: { id: 1 } } })
      expect(del).toHaveBeenCalledWith('/api/v1/transactions/{id}', { params: { path: { id: 3 } } })
      await waitFor(() => expect(screen.getByRole('button', { name: 'Seleccionar' })).toBeInTheDocument())
    })

    it('recategorizes the selected movements and leaves transfers alone', async () => {
      search.mockReturnValue(ok({ transactions: [exp(1, 'Uno'), leg(10, 11, -50)] }))
      put.mockReturnValue(ok(undefined))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      await userEvent.click(screen.getByRole('button', { name: /Uno/ }))
      await userEvent.click(screen.getByRole('button', { name: /Traspaso/ }))
      await userEvent.click(screen.getByRole('button', { name: /Recategorizar/ }))
      await userEvent.click(await screen.findByRole('option', { name: /Comida/ }))
      await waitFor(() => expect(put).toHaveBeenCalledTimes(1))
      expect(put).toHaveBeenCalledWith('/api/v1/transactions/{id}', { params: { path: { id: 1 } }, body: expect.objectContaining({ categoryId: 9 }) })
    })

    it('says so and sends nothing when only transfers are selected', async () => {
      search.mockReturnValue(ok({ transactions: [leg(10, 11, -50), leg(11, 10, 50)] }))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      await userEvent.click(screen.getAllByRole('button', { name: /Traspaso/ })[0]!)
      await userEvent.click(screen.getByRole('button', { name: /Mover a cuenta/ }))
      await userEvent.click(await screen.findByRole('option', { name: /Banco/ }))
      // The selection stays (nothing was moved) and no request goes out.
      await waitFor(() => expect(screen.getByRole('button', { name: /Mover a cuenta/ })).toBeEnabled())
      expect(screen.getByText('1 seleccionado')).toBeInTheDocument()
      expect(put).not.toHaveBeenCalled()
    })

    it('deletes a transfer once even when both legs are selected', async () => {
      search.mockReturnValue(ok({ transactions: [leg(10, 11, -50), leg(11, 10, 50)] }))
      del.mockReturnValue(ok(undefined))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      for (const row of screen.getAllByRole('button', { name: /Traspaso/ })) await userEvent.click(row)
      await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
      await waitFor(() => expect(del).toHaveBeenCalledTimes(1))
      expect(del).toHaveBeenCalledWith('/api/v1/transactions/transfers/{transactionId}', { params: { path: { transactionId: 10 } } })
    })

    it('keeps the selection and reports the error when the API refuses', async () => {
      search.mockReturnValue(ok({ transactions: [exp(1, 'Uno')] }))
      del.mockReturnValue(Promise.resolve({ response: Response.json({ detail: 'No se pudo' }, { status: 400 }) }))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      await userEvent.click(screen.getByRole('button', { name: /Uno/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
      await waitFor(() => expect(del).toHaveBeenCalled())
      expect(await screen.findByText('1 seleccionado')).toBeInTheDocument()
    })

    it('does not let adjustments be selected', async () => {
      search.mockReturnValue(ok({ transactions: [{ ...exp(7, 'Ajuste'), category: { name: 'Ajuste', type: 'Expense', systemCategoryCode: 'BALANCE_ADJUSTMENT' } }] }))
      wrap()
      await userEvent.click(await screen.findByRole('button', { name: 'Seleccionar' }))
      expect(screen.getByRole('button', { name: /Ajuste/ })).toBeDisabled()
    })
  })
})
