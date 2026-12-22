import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SmsImportSheet } from './sms-import'

const post = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { POST: (...a: unknown[]) => post(...a) } }))
const res = (body: unknown) => Promise.resolve({ response: new Response(JSON.stringify(body), { status: 200 }), data: body })

const close = vi.fn()
const openNew = vi.fn()
const wrap = () => render(<SmsImportSheet close={close} openNew={openNew} />)
const item = { type: 'Expense', amount: -9.5, dateLocal: '2026-12-21T09:00:00', merchant: 'Pollo Campero', description: 'Compra', suggestedAccountId: 2, suggestedCategoryId: 7, provider: 'BAC' }

beforeEach(() => { for (const m of [post, close, openNew]) m.mockReset() })

describe('SmsImportSheet', () => {
  it('analyzes the pasted text and opens the form prefilled with the chosen movement', async () => {
    post.mockReturnValue(res({ items: [item], totalDetected: 1, aiTrainingDataId: 1 }))
    wrap()
    expect(screen.getByRole('button', { name: 'Analizar' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Texto'), 'Compra aprobada por $9.50 en Pollo Campero')
    await userEvent.click(screen.getByRole('button', { name: 'Analizar' }))
    expect(await screen.findByText('Pollo Campero')).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/api/v1/text-import/analyze', { body: { text: 'Compra aprobada por $9.50 en Pollo Campero' } })
    await userEvent.click(screen.getByRole('button', { name: 'Usar' }))
    expect(close).toHaveBeenCalled()
    expect(openNew).toHaveBeenCalledWith('expense', undefined, expect.objectContaining({ amount: '9.5', prefill: expect.objectContaining({ merchant: 'Pollo Campero', accountId: '2', categoryId: '7', date: '2026-12-21' }) }))
  })

  it('says so when nothing is found', async () => {
    post.mockReturnValue(res({ items: [], totalDetected: 0, aiTrainingDataId: 1 }))
    wrap()
    await userEvent.type(screen.getByLabelText('Texto'), 'Tu código es 123456')
    await userEvent.click(screen.getByRole('button', { name: 'Analizar' }))
    await waitFor(() => expect(screen.getByText('No encontré ningún movimiento en este texto.')).toBeInTheDocument())
  })

  it('shows the API error', async () => {
    post.mockReturnValue(Promise.resolve({ response: Response.json({ detail: 'AI is unavailable.' }, { status: 400 }) }))
    wrap()
    await userEvent.type(screen.getByLabelText('Texto'), 'algo')
    await userEvent.click(screen.getByRole('button', { name: 'Analizar' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
