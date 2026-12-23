'use client'
import Link from 'next/link'
import { useTxForm } from '@/components/tx/tx-form-context'
import { Btn } from '@/components/ui'
import type { CalendarEvent } from '@/lib/api/calendar'

// What can be done right from a dated event: pay a card, or record what a loan pays back.
export function EventAction({ event }: { event: CalendarEvent }) {
  const { openNew } = useTxForm()
  const id = event.entityId
  if (!id || !event.amount) return null
  if (event.type === 'CreditDue') {
    return <Btn size="sm" aria-label={`Pagar ${event.title}`} onClick={() => openNew('transfer', undefined, { toAccountId: id, amount: Math.abs(event.amount!).toFixed(2) })}>Pagar</Btn>
  }
  if (event.type === 'LoanInstallment' || event.type === 'LoanDue') {
    return <Link href={`/prestamos?cobrar=${id}`} aria-label={`Cobrar a ${event.title}`} className="h-8 px-3 rounded-xl bg-soft grid place-items-center text-[13px] font-semibold shrink-0">Cobrar</Link>
  }
  return null
}
