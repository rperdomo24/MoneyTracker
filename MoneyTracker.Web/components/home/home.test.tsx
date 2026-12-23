import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cumulative } from './spend-card'
import { versusLastMonth } from './spend-card'
import { Home } from './home'

const openNew = vi.fn()
const openDetail = vi.fn()
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew, openDetail }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
// jsdom has no layout, so the chart cannot size itself; the data going into it is what is worth testing.
vi.mock('recharts', () => ({ ResponsiveContainer: ({ children }: { children: unknown }) => <div data-testid="chart">{children as never}</div>, ComposedChart: () => null, Area: () => null, Line: () => null, XAxis: () => null, Tooltip: () => null }))

const get = vi.fn()
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), POST: (...a: unknown[]) => post(...a) } }))

const ok = (data: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const bad = (detail: string): ReturnType<typeof ok> => Promise.resolve({ response: Response.json({ detail }, { status: 500 }), data: undefined })

const summary = { totalAssets: 1500, totalLiabilities: 250, netWorth: 1250 }
const widgets = {
  cashFlow: { totalIncome: 2000, totalExpenses: 640.5, netCashFlow: 1359.5, dailyBurnRate: 32, daysLeftInMonth: 10, projectedMonthEnd: 0 },
  budgetSummary: { totalBudgeted: 1000, totalUsed: 400, totalRemaining: 600, progressPercent: 40, budgetedCategoryCount: 2, healthLabel: 'On track', topCategories: [{ categoryName: 'Comida', categoryColor: '#000', budgetAmount: 300, usedAmount: 350, remainingAmount: -50, progressPercent: 117, isOverBudget: true, isNearLimit: false }] },
  spendingTrend: [{ date: '2026-12-01', label: '1', amount: 10 }, { date: '2026-12-02', label: '2', amount: 5 }],
  categoryBreakdown: [{ categoryId: 1, categoryName: 'Comida', categoryColor: '#000', amount: 400, percentage: 62.5 }],
}
const accounts = [
  { id: 1, name: 'Banco', type: 'Checking', currentBalance: 1500, includeInNetWorth: true },
  { id: 2, name: 'Visa', type: 'Credit', currentBalance: -250, creditLimit: 1000, availableCredit: 750, paymentDay: 5, includeInNetWorth: true },
]
const recent = { transactions: [{ id: 9, name: 'Almuerzo', date: '2026-12-20T13:00:00', amount: -8, category: { name: 'Comida', type: 'Expense' }, transactionType: 'Expense' }] }

const usage = (id: number, name: string, amount: number, used: number, paycheckPeriod = 'BiWeekly') =>
  ({ budget: { id, categoryId: id, amount, paycheckPeriod, includeChildren: false }, category: { id, name, type: 'Expense', parentId: null, color: '#222' }, used })
const budgets = [usage(1, 'Comida', 300, 350), usage(2, 'Casa', 700, 50)]

function route({ alerts = [] as unknown[], summaryResult = ok(summary), w = widgets as unknown, rows = budgets as unknown[] } = {}) {
  get.mockImplementation((path: string) => (path.endsWith('/summary') ? summaryResult : path.endsWith('/alerts') ? ok(alerts) : path.includes('/calendar/') ? ok({}) : path.endsWith('/budgets/monthly') ? ok(rows) : ok(accounts)))
  post.mockImplementation((path: string) => (path.endsWith('/widgets') ? ok(w) : ok(recent)))
}
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Home /></QueryClientProvider>)

beforeEach(() => { get.mockReset(); post.mockReset(); openNew.mockReset(); openDetail.mockReset(); localStorage.clear() })

describe('Home', () => {
  it('compares spending with last month up to the same day', () => {
    const last = [{ date: '2026-11-01', label: '1', amount: 100 }, { date: '2026-11-23', label: '23', amount: 20 }, { date: '2026-11-30', label: '30', amount: 500 }]
    expect(versusLastMonth(94, last, 23)).toBe(-26)
    expect(versusLastMonth(94, [], 23)).toBeNull()
  })

  it('shows balance, cards, month spending, budget and recent movements from the API', async () => {
    route()
    wrap()
    expect(await screen.findByText('$1,250.00')).toBeInTheDocument()
    expect(screen.getByText('$1,500.00')).toBeInTheDocument()
    expect(screen.getByText('−$250.00')).toBeInTheDocument()
    expect(screen.getByText('2 de 2 cuentas incluidas')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Visa/ })).toHaveAttribute('href', '/cuentas/2')
    expect(await screen.findByText('$640.50')).toBeInTheDocument()
    expect(screen.getByText('$600')).toBeInTheDocument()
    expect(screen.getByText(/62%|63%/)).toBeInTheDocument()
    expect(await screen.findByText('Almuerzo')).toBeInTheDocument()
    expect(screen.queryByText('Alertas')).not.toBeInTheDocument()
  })

  it('opens the form from the quick actions and from a recent movement', async () => {
    route()
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Gasto' }))
    expect(openNew).toHaveBeenCalledWith('expense')
    await userEvent.click(await screen.findByRole('button', { name: /Almuerzo/ }))
    expect(openDetail).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }))
  })

  it('hides amounts and remembers the choice', async () => {
    route()
    wrap()
    await screen.findByText('$1,250.00')
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar montos' }))
    await waitFor(() => expect(screen.queryByText('$1,250.00')).not.toBeInTheDocument())
    expect(localStorage.getItem('mt:hide-amounts')).toBe('1')
    expect(screen.getByRole('button', { name: 'Mostrar montos' })).toBeInTheDocument()
  })

  it('shows alerts only when the API returns some', async () => {
    route({ alerts: [{ type: 'LowBalance', accountName: 'Banco', message: 'Saldo bajo', isUrgent: true, amount: 5, limit: 50 }] })
    wrap()
    const section = (await screen.findByText('Alertas')).closest('section')!
    expect(within(section).getByText('Saldo bajo')).toBeInTheDocument()
  })

  it('shows a call to action when there are no budgets', async () => {
    route({ rows: [] })
    wrap()
    expect(await screen.findByRole('link', { name: 'Crear presupuestos' })).toHaveAttribute('href', '/planear/presupuestos')
  })

  it('keeps the rest of the page when one block fails, and retries it', async () => {
    route({ summaryResult: bad('Resumen no disponible') })
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('Resumen no disponible')
    expect(await screen.findByText('$640.50')).toBeInTheDocument()
    get.mockImplementation((path: string) => (path.endsWith('/summary') ? ok(summary) : path.endsWith('/alerts') ? ok([]) : ok(accounts)))
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('$1,250.00')).toBeInTheDocument()
  })
})

describe('cumulative', () => {
  it('adds up the daily amounts', () => {
    expect(cumulative(widgets.spendingTrend).map(p => p.total)).toEqual([10, 15])
  })
})

describe('Home budget card over budget', () => {
  it('shows what is left in red as exceeded, with the same rows Planear counts', async () => {
    // The category without a budget (id 0) must not inflate what was spent.
    route({ rows: [usage(1, 'Taxi', 100, 250), usage(0, 'Initial Balance', 0, 500)] })
    wrap()
    expect(await screen.findByText('−$150')).toHaveClass('text-neg')
    expect(screen.getByText('excedido')).toBeInTheDocument()
    expect(screen.getByText('$250 / $100')).toHaveClass('text-neg')
    expect(screen.queryByText('Initial Balance')).not.toBeInTheDocument()
  })
})

describe('Home budget card fortnight view', () => {
  it('switches to the fortnight budgets and remembers the choice', async () => {
    localStorage.clear()
    route()
    const base = get.getMockImplementation()!
    // Both fortnights are covered so the test does not depend on today's date.
    get.mockImplementation((path: string, ...rest: unknown[]) => (path.endsWith('/budgets/monthly') ? ok([usage(1, 'Mercado', 200, 50, 'FirstOnly'), usage(2, 'Gasolina', 120, 30, 'SecondOnly')]) : base(path, ...rest)))
    wrap()
    await userEvent.click(await screen.findByRole('radio', { name: 'Quincena' }))
    expect(await screen.findByText(/quincena$/)).toBeInTheDocument()
    expect(screen.getByText(/Mercado|Gasolina/)).toBeInTheDocument()
    expect(localStorage.getItem('mt:budget-view')).toBe('fortnight')
    localStorage.clear()
  })
})
