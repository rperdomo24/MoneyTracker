import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CreditCard, Handshake, MessageSquareText, type LucideIcon } from 'lucide-react'
import { useProfile, type Feature } from '@/lib/api/use-profile'
import type { TxType } from '@/lib/tx-form'

export type ActionContext = { go: (href: string) => void; openForm: (type?: TxType) => void; openSms: () => void }
export type QuickAction = { key: string; label: string; icon: LucideIcon; feature?: Feature; run: (ctx: ActionContext) => void }

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'gasto', label: 'Gasto', icon: ArrowUpRight, run: c => c.openForm('expense') },
  { key: 'ingreso', label: 'Ingreso', icon: ArrowDownLeft, run: c => c.openForm('income') },
  { key: 'transferir', label: 'Transferir', icon: ArrowLeftRight, run: c => c.openForm('transfer') },
  { key: 'sms', label: 'Pegar SMS', icon: MessageSquareText, feature: 'sms_import', run: c => c.openSms() },
  // Each card on /cuentas has its own "Pagar" button with the amount due.
  { key: 'pagar', label: 'Pagar tarjeta', icon: CreditCard, run: c => c.go('/cuentas') },
  { key: 'cobrar', label: 'Cobrar préstamo', icon: Handshake, run: c => c.go('/prestamos?cobrar=elegir') },
]

export function useQuickActions() {
  const features = useProfile().data?.features
  return QUICK_ACTIONS.filter(a => !a.feature || features?.includes(a.feature))
}
