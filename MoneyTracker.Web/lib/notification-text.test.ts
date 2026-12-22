import { describe, expect, it } from 'vitest'
import type { AppNotification } from './api/notifications'
import { notificationText } from './notification-text'

const n = (type: AppNotification['type'], title: string, message: string): AppNotification => ({ id: 1, type, title, message, isRead: false, createdAt: '2026-12-21T00:00:00Z' })

describe('notificationText', () => {
  it('translates the shapes the jobs write', () => {
    expect(notificationText(n('EmailTransactionsFound', 'New bank transaction emails found', '4 new email(s) look like bank transactions. Review them to import.'))).toEqual({ title: '4 correos bancarios por revisar', detail: 'Gmail', action: 'Revisar' })
    expect(notificationText(n('LoanReminder', 'Loan payment due in 1 day(s)', 'Installment #2 for Juan ($50.00) is due on Dec 22, 2026.'))).toEqual({ title: 'Cuota de Juan · mañana', detail: '$50.00', action: 'Cobrar' })
    expect(notificationText(n('BudgetAlert', 'Budget exceeded: Comida', "You've used 112% of your Comida budget ($336.00 / $300.00)."))).toEqual({ title: 'Comida al 112% del presupuesto', detail: '$336.00 de $300.00', action: 'Ver' })
    expect(notificationText(n('CreditCardCut', 'Statement closes in 3 day(s): Visa', "Your statement for 'Visa' closes in 3 day(s) (day 25, Dec 25). Review your charges."))).toMatchObject({ title: 'Corte de Visa · en 3 días', action: 'Ver' })
    expect(notificationText(n('CreditCardDue', 'Credit card payment is due today: Visa', "Payment of $454.50 is due today for 'Visa' (day 5, Dec 05)."))).toEqual({ title: 'Pago de Visa · vence hoy', detail: '$454.50', action: 'Pagar' })
    expect(notificationText(n('CreditCardDue', 'Credit card payment was due 3d ago (OVERDUE): Visa', 'Payment of $10.00 was due 3d ago (OVERDUE) for'))).toMatchObject({ title: 'Pago de Visa · vencido hace 3 d' })
    expect(notificationText(n('CalendarReminder', 'Reminder: Renovar licencia', 'You have a reminder today: Renovar licencia'))).toEqual({ title: 'Renovar licencia', detail: 'Recordatorio de hoy', action: 'Ver' })
    expect(notificationText(n('GoalContributionReminder', 'Savings reminder: Viaje', "Time to save $100.00 toward your goal 'Viaje'."))).toEqual({ title: 'Ahorro: Viaje', detail: 'Aporta $100.00', action: 'Aportar' })
  })
  it('shows an unknown shape as it comes', () => {
    expect(notificationText(n('General', 'Hello', 'World'))).toEqual({ title: 'Hello', detail: 'World', action: 'Ver' })
    expect(notificationText(n('LoanReminder', 'Something else', 'Other'))).toMatchObject({ title: 'Something else', detail: 'Other' })
  })
})
