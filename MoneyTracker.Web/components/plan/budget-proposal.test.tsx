import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BudgetProposalSheet } from './budget-proposal'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
const put = vi.fn()
const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const line = (categoryId: number, name: string, proposed: number, existing: number | null = null) => ({ categoryId, name, average: proposed, proposed, nonMonthly: false, existing, canCreate: true })
vi.mock('@/lib/api/client', () => ({
  api: {
    GET: () => ok({ year: 2026, month: 12, monthsUsed: 3, income: 500, incomeIsEstimate: false, cardDebt: 0, lines: [line(1, 'Comida', 300), line(2, 'Gas', 100), line(3, 'Luz', 40, 45)] }),
    PUT: (...a: unknown[]) => put(...a),
  },
}))

describe('BudgetProposalSheet', () => {
  it('creates only the ticked categories that have no budget, with the edited amount', async () => {
    put.mockReturnValue(ok())
    const close = vi.fn()
    render(<QueryClientProvider client={new QueryClient()}><BudgetProposalSheet close={close} /></QueryClientProvider>)
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Crear Gas' }))
    const food = screen.getByLabelText('Monto de Comida')
    await userEvent.clear(food)
    await userEvent.type(food, '320')
    expect(screen.getByRole('checkbox', { name: 'Crear Luz' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Crear 1 presupuesto' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledWith('/api/v1/budgets', { body: expect.objectContaining({ categoryId: 1, amount: 320, month: 12 }) })
  })
})
