import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/lib/api/calendar'
import { EventAction } from './event-action'

const openNew = vi.fn()
vi.mock('@/components/tx/tx-form-context', () => ({ useTxForm: () => ({ openNew }) }))
const event = (over: Partial<CalendarEvent>): CalendarEvent => ({ type: 'CreditDue', title: 'Visa', subtitle: null, amount: 200, color: null, entityId: 2, navigationUrl: null, ...over })

describe('EventAction', () => {
  it('opens a transfer to the card with what is due', async () => {
    render(<EventAction event={event({})} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pagar Visa' }))
    expect(openNew).toHaveBeenCalledWith('transfer', undefined, { toAccountId: 2, amount: '200.00' })
  })
  it('links a loan installment to its payment form, and offers nothing without an amount', () => {
    const { container, rerender } = render(<EventAction event={event({ type: 'LoanInstallment', title: 'Ana', entityId: 7 })} />)
    expect(screen.getByRole('link', { name: 'Cobrar a Ana' })).toHaveAttribute('href', '/prestamos?cobrar=7')
    rerender(<EventAction event={event({ amount: null })} />)
    expect(container).toBeEmptyDOMElement()
  })
})
