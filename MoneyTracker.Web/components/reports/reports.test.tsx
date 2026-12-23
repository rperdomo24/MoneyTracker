import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Reportes } from './reports'

const post = vi.fn()
const get = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { POST: (...a: unknown[]) => post(...a), GET: (...a: unknown[]) => get(...a) } }))

const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }), data: undefined })

const report = {
  year: 2026, month: 12,
  summary: { totalIncome: 3000, totalExpenses: 1000, finalBalance: 2000, totalCard: 600, totalCash: 400, transactionCount: 14 },
  categorySummary: [{ categoryName: 'Ocio', totalSpent: 250, transactionCount: 1, color: null }, { categoryName: 'Comida', totalSpent: 750, transactionCount: 6, color: '#0d9488' }],
  incomeCategorySummary: [{ categoryName: 'Salario', totalSpent: 3000, transactionCount: 1, color: null }],
  cardSummary: [{ accountId: 1, accountName: 'Visa', cardName: 'Visa Oro', bankName: 'Banco', totalSpent: 600, transactionCount: 5, estimatedBenefit: 12 }, { accountId: 2, accountName: 'Otra', cardName: 'Otra', bankName: null, totalSpent: 0, transactionCount: 0, estimatedBenefit: 0 }],
  merchantSummary: [{ merchantName: 'Super', totalSpent: 400, transactionCount: 3, topCategory: 'Comida' }],
  recommendations: [{ message: 'Paga el súper con Visa Oro' }],
  transactions: [
    { date: '2026-12-03T00:00:00', name: 'Compra', categoryName: 'Comida', amount: 50, isExpense: true, accountName: 'Visa', merchant: 'Super' },
    { date: '2026-12-04T00:00:00', name: 'Cine', categoryName: 'Ocio', amount: 20, isExpense: true, accountName: 'Visa', merchant: '' },
  ],
}

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Reportes /></QueryClientProvider>)

let admin = true
beforeEach(() => {
  admin = true
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, 10) })
  post.mockReset()
  get.mockReset()
  post.mockImplementation(() => ok(report))
  get.mockImplementation((path: string) => (path === '/api/v1/profile' ? Promise.resolve({ response: Response.json({ canManageFeatures: admin }) }) : path === '/api/v1/accounts' ? ok([{ id: 1, name: 'Visa', color: '#1d3fd1' }]) : path === '/api/v1/categories/flat' ? ok([{ id: 1, name: 'Comida' }, { id: 2, name: 'Ocio' }]) : fail('Sin análisis')))
})
afterEach(() => vi.useRealTimers())

describe('Reportes', () => {
  it('shows the month totals, categories sorted by amount, cards and merchants', async () => {
    wrap()
    expect(await screen.findByText('Diciembre de 2026')).toBeInTheDocument()
    expect(await screen.findByText('+$3,000.00')).toBeInTheDocument()
    expect(screen.getByText('−$1,000.00')).toBeInTheDocument()
    expect(screen.getByText('+$2,000.00')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Comida: \$750\.00, Ocio: \$250\.00/ })).toBeInTheDocument()
    expect(screen.getByText(/5 compras · más en Comida/)).toBeInTheDocument()
    expect(screen.getByText('Visa Oro')).toBeInTheDocument()
    expect(screen.getByText('Otra')).toBeInTheDocument()
    expect(screen.getByText(/\+\$12\.00 beneficio/)).toBeInTheDocument()
    expect(screen.getByText('Paga el súper con Visa Oro')).toBeInTheDocument()
    expect(within(screen.getByText('Comercios principales').closest('div')!).getByText('Super')).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/api/v1/reports/monthly', { body: { year: 2026, month: 12 } })
  })

  it('hides the AI analysis from everyone but the admin', async () => {
    admin = false
    wrap()
    await screen.findByText('+$3,000.00')
    expect(screen.queryByText('Análisis con IA')).not.toBeInTheDocument()
  })

  it('changes month', async () => {
    wrap()
    await screen.findByText('+$3,000.00')
    await userEvent.click(screen.getByRole('button', { name: 'Mes anterior' }))
    expect(await screen.findByText('Noviembre de 2026')).toBeInTheDocument()
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/api/v1/reports/monthly', { body: { year: 2026, month: 11 } }))
  })

  it('says so when the month has no movements', async () => {
    post.mockImplementation(() => ok({ ...report, summary: { ...report.summary, transactionCount: 0 } }))
    wrap()
    expect(await screen.findByText('No hay movimientos en este mes.')).toBeInTheDocument()
  })

  it('shows the error when the report cannot load', async () => {
    post.mockImplementation(() => fail('No se pudo cargar'))
    wrap()
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar')
  })
})

describe('Reportes extras', () => {
  it('shows the savings rate and offers a CSV download', async () => {
    wrap()
    expect(await screen.findByText('67%', { selector: '.num' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar CSV' })).toBeEnabled()
  })

  it('switches to a range, sends the picked categories and hides month-only cards', async () => {
    wrap()
    await screen.findByText('+$3,000.00')
    await userEvent.click(screen.getByRole('radio', { name: 'Por rango' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ocio' }))
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/api/v1/reports/range', { body: expect.objectContaining({ categoryNames: ['Ocio'] }) }))
    expect(screen.queryByText('Por tarjeta')).not.toBeInTheDocument()
    expect(screen.queryByText('Recomendaciones')).not.toBeInTheDocument()
  })

  it('runs the AI analysis and shows the text', async () => {
    post.mockImplementation((path: string) => (path.endsWith('ai-analysis') ? ok('Gastaste mucho en comida.') : ok(report)))
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Analizar' }))
    expect(await screen.findByText('Gastaste mucho en comida.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeInTheDocument()
  })
})
