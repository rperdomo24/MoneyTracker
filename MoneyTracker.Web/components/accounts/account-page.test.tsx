import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountPage } from './account-page'

const openNew = vi.fn()
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew, openEdit: vi.fn() }) }))
const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }), usePathname: () => '/cuentas/2', useSearchParams: () => new URLSearchParams('acc=1') }))

const search = vi.fn()
const flip = vi.fn()
const del = vi.fn()
const history = { in: 40, out: 15, count: 3, points: [{ date: '2026-12-01', balance: 10 }] }
const get = vi.fn((...[path]: [string, { params: { query?: { days?: number } } }?]) => ok(path.endsWith('accounts') ? accounts : path.endsWith('/history') ? history : []))
const accounts = [
  { id: 1, name: 'Banco', type: 'Checking', currentBalance: 10 },
  { id: 2, name: 'Visa', type: 'Credit', currentBalance: -250, creditLimit: 1000, availableCredit: 750, cutDay: 15, paymentDay: 5 },
]
const ok = (data: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
vi.mock('@/lib/api/client', () => ({
  api: { GET: (path: string, init?: never) => get(path, init), PATCH: (...a: unknown[]) => flip(...a), PUT: (...a: unknown[]) => flip(...a), DELETE: (...a: unknown[]) => del(...a), POST: (...a: unknown[]) => search(...a) },
}))

const wrap = (id: number) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AccountPage id={id} /></QueryClientProvider>)

beforeEach(() => { search.mockReset(); search.mockReturnValue(ok({ transactions: [] })); openNew.mockReset() })

describe('AccountPage', () => {
  it('shows a credit card as debt, pins the list to that account and opens the form on it', async () => {
    wrap(2)
    expect(await screen.findByText('Deuda en el tiempo')).toBeInTheDocument()
    for (const kpi of ['Disponible', 'Próximo corte', 'Pagar antes de']) expect(screen.getByText(kpi, { selector: 'dt' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pagar $250.00' }))
    expect(openNew).toHaveBeenCalledWith('transfer', undefined, { toAccountId: 2, amount: '250.00' })
    expect(screen.queryByRole('combobox', { name: 'Cuenta' })).toBeNull()
    // the URL's acc=1 must not override the page's own account
    await vi.waitFor(() => expect(search).toHaveBeenCalled())
    expect(search.mock.calls[0]![1].body.accountIds).toEqual([2])
    await userEvent.click(screen.getByRole('button', { name: /Transferir/ }))
    expect(openNew).toHaveBeenCalledWith('transfer', 2)
  })

  it('shows the month apart from the chart, which starts at 90 days', async () => {
    wrap(1)
    expect(await screen.findByText('+$40.00')).toBeInTheDocument()
    expect(screen.getByText('−$15.00')).toBeInTheDocument()
    const days = get.mock.calls.filter(c => c[0].endsWith('/history')).map(c => c[1]!.params.query!.days)
    expect(days).toContain(90)
    expect(days).toContain(new Date().getDate())
    expect(screen.getByRole('switch', { name: 'Contar en el balance global' })).toBeInTheDocument()
  })

  it('deletes only after the name is typed, then leaves the page', async () => {
    del.mockReturnValue(ok(null))
    search.mockReturnValue(ok({ transactions: [{ id: 1 }, { id: 2 }] }))
    wrap(1)
    await userEvent.click(await screen.findByRole('button', { name: 'Ajustes' }))
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar cuenta' }))
    expect(await screen.findByText(/sus 2 movimientos/)).toBeInTheDocument()
    const confirm = screen.getByRole('button', { name: 'Eliminar definitivamente' })
    expect(confirm).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Nombre de la cuenta'), 'Banco')
    await userEvent.click(confirm)
    await vi.waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/accounts/{id}', { params: { path: { id: 1 } } }))
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/cuentas'))
  })

  it('says so when the account does not exist', async () => {
    wrap(99)
    expect(await screen.findByText(/Cuenta no encontrada/)).toBeInTheDocument()
  })
})
