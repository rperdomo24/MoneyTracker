import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CategoryNode } from '@/lib/api/categories'
import { CategoryMerge } from './category-merge'

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }))
const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })
const post = vi.fn((path: string) => ok(path.includes('search') ? { transactions: [{ id: 11, categoryId: 1 }, { id: 12, categoryId: 9 }] } : undefined))
vi.mock('@/lib/api/client', () => ({ api: { GET: () => ok({ subcategoryNames: [], budgets: [{ year: 2026, month: 12, amount: 50, willBeDropped: true }] }), POST: (path: string) => post(path) } }))

const tops = [{ id: 1, name: 'Cine', type: 'Expense' }, { id: 2, name: 'Ocio', type: 'Expense' }, { id: 3, name: 'Sueldo', type: 'Income' }] as CategoryNode[]

describe('CategoryMerge', () => {
  it('shows what moves before merging, then moves the movements of that category', async () => {
    const close = vi.fn()
    render(<QueryClientProvider client={new QueryClient()}><CategoryMerge source={tops[0]!} tops={tops} close={close} /></QueryClientProvider>)
    expect(screen.queryByRole('option', { name: 'Sueldo' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fusionar' })).toBeDisabled()
    await userEvent.selectOptions(screen.getByLabelText('Con'), '2')
    expect(await screen.findByText(/movimiento pasa a “Ocio”/)).toBeInTheDocument()
    expect(screen.getByText('se descarta: el destino ya tiene')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalledWith('/api/v1/categories/{id}/merge')
    await userEvent.click(screen.getByRole('button', { name: 'Fusionar' }))
    await waitFor(() => expect(close).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/api/v1/categories/{id}/merge')
  })
})
