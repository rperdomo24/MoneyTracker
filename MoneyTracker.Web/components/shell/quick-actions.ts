import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Handshake, MessageSquareText, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'

export type QuickAction = { key: string; label: string; icon: LucideIcon; run: (go: (href: string) => void) => void }

// The movement form and SMS import arrive in later phases; until then these only acknowledge the click.
const soon = () => void toast('Esta función estará disponible pronto.')

export const QUICK_ACTIONS: QuickAction[] = [
  { key: 'gasto', label: 'Gasto', icon: ArrowUpRight, run: soon },
  { key: 'ingreso', label: 'Ingreso', icon: ArrowDownLeft, run: soon },
  { key: 'transferir', label: 'Transferir', icon: ArrowLeftRight, run: soon },
  { key: 'sms', label: 'Pegar SMS', icon: MessageSquareText, run: soon },
  { key: 'cobrar', label: 'Cobrar préstamo', icon: Handshake, run: go => go('/prestamos') },
]
