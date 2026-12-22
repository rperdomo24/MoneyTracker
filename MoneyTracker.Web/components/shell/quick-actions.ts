import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CreditCard, Handshake, MessageSquareText, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import type { TxType } from '@/lib/tx-form'

export type ActionContext = { go: (href: string) => void; openForm: (type?: TxType) => void }
export type QuickAction = { key: string; label: string; icon: LucideIcon; run: (ctx: ActionContext) => void }

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'gasto', label: 'Gasto', icon: ArrowUpRight, run: c => c.openForm('expense') },
  { key: 'ingreso', label: 'Ingreso', icon: ArrowDownLeft, run: c => c.openForm('income') },
  { key: 'transferir', label: 'Transferir', icon: ArrowLeftRight, run: c => c.openForm('transfer') },
  // SMS import arrives in a later phase.
  { key: 'sms', label: 'Pegar SMS', icon: MessageSquareText, run: () => void toast('Esta función estará disponible pronto.') },
  // Each card on /cuentas has its own "Pagar" button with the amount due.
  { key: 'pagar', label: 'Pagar tarjeta', icon: CreditCard, run: c => c.go('/cuentas') },
  { key: 'cobrar', label: 'Cobrar préstamo', icon: Handshake, run: c => c.go('/prestamos') },
]
