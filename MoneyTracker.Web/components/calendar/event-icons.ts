import { Bell, CreditCard, Flag, Handshake, PiggyBank, Repeat, WalletCards, type LucideIcon } from 'lucide-react'
import type { EventType } from '@/lib/api/calendar'

// One icon per kind of calendar event, shared by the calendar and the Inicio "next 14 days" card.
export const EVENT_ICONS: Record<EventType, LucideIcon> = {
  CreditCut: CreditCard,
  CreditDue: WalletCards,
  Recurring: Repeat,
  LoanInstallment: Handshake,
  LoanDue: Handshake,
  GoalDeadline: Flag,
  GoalContribution: PiggyBank,
  Reminder: Bell,
}
