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
const accounts = [
  { id: 1, name: 'Banco', type: 'Checking', currentBalance: 10 },
  { id: 2, name: 'Visa', type: 'Credit', currentBalance: -250, creditLimit: 1000, availableCredit: 750, cutDay: 15, paymentDay: 5 },
]
const ok = (data: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
vi.mock('@/lib/api/client', () => ({
  api: { GET: (path: string) => ok(path.endsWith('accounts') ? accounts : []), POST: (...a: unknown[]) => search(...a) },
}))

const wrap = (id: number) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AccountPage id={id} /></QueryClientProvider>)

beforeEach(() => { search.mockReset(); search.mockReturnValue(ok({ transactions: [] })); openNew.mockReset() })

describe('AccountPage', () => {
  it('shows a credit card as debt, pins the list to that account and opens the form on it', async () => {
    wrap(2)
    expect(await screen.findByRole('heading', { name: 'Visa' })).toBeInTheDocument()
    expect(screen.getByText('Deuda actual')).toBeInTheDocument()
    expect(screen.getByText('Día 15')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Cuenta' })).toBeNull()
    // the URL's acc=1 must not override the page's own account
    await vi.waitFor(() => expect(search).toHaveBeenCalled())
    expect(search.mock.calls[0]![1].body.accountIds).toEqual([2])
    await userEvent.click(screen.getByRole('button', { name: /Transferir/ }))
    expect(openNew).toHaveBeenCalledWith('transfer', 2)
  })

  it('says so when the account does not exist', async () => {
    wrap(99)
    expect(await screen.findByText(/Cuenta no encontrada/)).toBeInTheDocument()
  })
})
