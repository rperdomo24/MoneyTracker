import type { AppNotification } from './api/notifications'

export type NotificationText = { title: string; detail: string; action: string }

// "today" / "in 3 day(s)" as the API writes them -> Spanish.
function when(s: string): string {
  const m = s.match(/^in (\d+) day\(s\)$/)
  if (s === 'today') return 'hoy'
  if (m) return m[1] === '1' ? 'mañana' : `en ${m[1]} días`
  return s
}

// The jobs write notifications in English; known shapes are translated here and anything else is shown as it comes.
export function notificationText(n: AppNotification): NotificationText {
  const t = n.title
  const msg = n.message
  let m: RegExpMatchArray | null
  switch (n.type) {
    case 'EmailTransactionsFound':
      return (m = msg.match(/^(\d+) new email/))
        ? { title: `${m[1]} ${m[1] === '1' ? 'correo bancario' : 'correos bancarios'} por revisar`, detail: 'Gmail', action: 'Revisar' }
        : { title: t, detail: msg, action: 'Revisar' }
    case 'LoanReminder': {
      const a = t.match(/^Loan payment due (.+)$/)
      const b = msg.match(/^Installment #\d+ for (.+) \((\$[\d,.]+)\) is due on/)
      return a && b ? { title: `Cuota de ${b[1]} · ${when(a[1]!)}`, detail: b[2]!, action: 'Cobrar' } : { title: t, detail: msg, action: 'Cobrar' }
    }
    case 'BudgetAlert': {
      const a = t.match(/^Budget exceeded: (.+)$/)
      const b = msg.match(/^You've used (\d+)% of your .+ budget \((\$[\d,.]+) \/ (\$[\d,.]+)\)\.$/)
      return a && b ? { title: `${a[1]} al ${b[1]}% del presupuesto`, detail: `${b[2]} de ${b[3]}`, action: 'Ver' } : { title: t, detail: msg, action: 'Ver' }
    }
    case 'CreditCardCut': {
      const a = t.match(/^Statement closes (.+): (.+)$/)
      return a ? { title: `Corte de ${a[2]} · ${when(a[1]!)}`, detail: 'Revisa tus cargos', action: 'Ver' } : { title: t, detail: msg, action: 'Ver' }
    }
    case 'CreditCardDue': {
      const a = t.match(/^Credit card payment (.+): (.+)$/)
      const b = msg.match(/^Payment of (\$[\d,.]+) /)
      const label = a?.[1] ?? ''
      const late = label.match(/^was due (\d+)d ago/)
      const text = late ? `vencido hace ${late[1]} d` : label === 'is due today' ? 'vence hoy' : (m = label.match(/^is due in (\d+) day\(s\)$/)) ? `vence ${when(`in ${m[1]} day(s)`)}` : label
      return a ? { title: `Pago de ${a[2]} · ${text}`, detail: b?.[1] ?? msg, action: 'Pagar' } : { title: t, detail: msg, action: 'Pagar' }
    }
    case 'CalendarReminder':
      return (m = t.match(/^Reminder: (.+)$/)) ? { title: m[1]!, detail: 'Recordatorio de hoy', action: 'Ver' } : { title: t, detail: msg, action: 'Ver' }
    case 'GoalContributionReminder': {
      const a = t.match(/^Savings reminder: (.+)$/)
      const b = msg.match(/^Time to save (.+) toward your goal/)
      return a ? { title: `Ahorro: ${a[1]}`, detail: b ? `Aporta ${b[1] === 'your planned amount' ? 'lo planeado' : b[1]}` : msg, action: 'Aportar' } : { title: t, detail: msg, action: 'Aportar' }
    }
    default:
      return { title: t, detail: msg, action: 'Ver' }
  }
}
