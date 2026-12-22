import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Transaction } from '@/lib/api/types'
import { TxDetailSheet } from './tx-detail'

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }))
const del = vi.fn()
const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { DELETE: (...a: unknown[]) => del(...a), POST: (...a: unknown[]) => post(...a) } }))
const ok = (data?: unknown) => Promise.resolve({ response: new Response(null, { status: 200 }), data })

const tx: Transaction = { id: 7, name: 'Almuerzo', merchantName: 'Pupusería', date: '2026-12-20T13:00:00', amount: -8.25, description: 'con Ana', category: { name: 'Comida', type: 'Expense' }, account: { name: 'Banco' } }
const wrap = (t: Transaction, close = vi.fn(), onEdit = vi.fn()) => ({ close, onEdit, ...render(<QueryClientProvider client={new QueryClient()}><TxDetailSheet tx={t} close={close} onEdit={onEdit} /></QueryClientProvider>) })

beforeEach(() => { del.mockReset(); post.mockReset() })

describe('TxDetailSheet', () => {
  it('shows the movement and its details', () => {
    wrap(tx)
    expect(screen.getByText('Pupusería')).toBeInTheDocument()
    expect(screen.getByText('−$8.25')).toBeInTheDocument()
    expect(screen.getByText('Banco')).toBeInTheDocument()
    expect(screen.getByText('Comida')).toBeInTheDocument()
    expect(screen.getByText('con Ana')).toBeInTheDocument()
  })

  it('goes to the edit form', async () => {
    const { onEdit } = wrap(tx)
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(onEdit).toHaveBeenCalled()
  })

  it('deletes with undo and closes', async () => {
    del.mockReturnValue(ok())
    const { close } = wrap(tx)
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/api/v1/transactions/{id}', { params: { path: { id: 7 } } }))
    await waitFor(() => expect(close).toHaveBeenCalled())
  })

  it('stays open when deleting fails', async () => {
    del.mockReturnValue(Promise.resolve({ response: Response.json({ detail: 'No se pudo' }, { status: 400 }) }))
    const { close } = wrap(tx)
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(del).toHaveBeenCalled())
    expect(close).not.toHaveBeenCalled()
  })

  it('shows adjustments read-only', () => {
    wrap({ ...tx, amount: 20, name: 'Ajuste', merchantName: null, category: { name: 'Ajuste de saldo', type: 'Income', systemCategoryCode: 'BALANCE_ADJUSTMENT_UP' } })
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
  })
})
