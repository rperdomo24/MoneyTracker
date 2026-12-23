'use client'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, CalendarDays, CreditCard, Handshake, Info, Mail, PiggyBank, Target, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Async, Btn, Card, Sheet } from '@/components/ui'
import { markAllRead, markRead, useNotifications, type AppNotification, type NotificationType } from '@/lib/api/notifications'
import { keys } from '@/lib/api/queries'
import { blazorHref } from '@/lib/calendar'
import { cx } from '@/lib/cx'
import { notificationText } from '@/lib/notification-text'
import { useDueSoon } from '@/lib/api/due-soon'

const META: Record<NotificationType, [LucideIcon, 'neg' | 'warn' | 'brand' | 'pos']> = {
  BudgetAlert: [Target, 'neg'], LoanReminder: [Handshake, 'warn'], General: [Info, 'brand'], CreditCardCut: [CreditCard, 'brand'], CreditCardDue: [CreditCard, 'neg'],
  CalendarReminder: [CalendarDays, 'warn'], GoalContributionReminder: [PiggyBank, 'pos'], EmailTransactionsFound: [Mail, 'brand'],
}
const TONE = { neg: 'bg-neg/12 text-neg', warn: 'bg-warn/15 text-warn', brand: 'bg-brand2/12 text-brand2', pos: 'bg-pos/12 text-pos' }

export function NotificationsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient()
  const router = useRouter()
  const query = useNotifications(open)
  const refresh = () => qc.invalidateQueries({ queryKey: keys.notifications })

  async function run(task: () => Promise<unknown>) {
    try { await task(); await refresh() } catch (e) { toast.error(e instanceof Error ? e.message : 'No se pudo actualizar la notificación.') }
  }
  const open_ = (n: AppNotification) => {
    if (!n.isRead) void run(() => markRead(n.id))
    const href = blazorHref(n.link)
    if (href) { onOpenChange(false); router.push(href) }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Notificaciones"
      footer={query.data?.some(n => !n.isRead) ? <Btn className="w-full" onClick={() => void run(markAllRead)}>Marcar todas como leídas</Btn> : null}>
      <Async query={query}>
        {items => items.length ? (
          <ul className="flex flex-col gap-2">
            {items.map(n => {
              const [Icon, tone] = META[n.type] ?? META.General
              const text = notificationText(n)
              return (
                <li key={n.id}>
                  <Card className="flex items-center gap-3 p-3 pl-4">
                    <span className={cx('grid place-items-center w-10 h-10 rounded-xl shrink-0', TONE[tone])} aria-hidden="true"><Icon size={18} /></span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[14px] flex items-center gap-1.5">{!n.isRead && <i className="w-2 h-2 rounded-full bg-brand2 shrink-0" aria-label="Sin leer" />}<span className="truncate">{text.title}</span></div>
                      <div className="text-mute text-[13px] truncate">{text.detail}</div>
                    </div>
                    {blazorHref(n.link) ? <Btn size="sm" onClick={() => open_(n)}>{text.action}</Btn> : !n.isRead ? <Btn size="sm" onClick={() => open_(n)}>Leída</Btn> : null}
                  </Card>
                </li>
              )
            })}
          </ul>
        ) : <NothingNew onNavigate={() => onOpenChange(false)} />}
      </Async>
    </Sheet>
  )
}

// "Todo al día" only when nothing is pending or overdue for the next three days.
function NothingNew({ onNavigate }: { onNavigate: () => void }) {
  const due = useDueSoon()
  return (
    <div className="text-center text-mute py-16">
      <Bell className="mx-auto mb-3" />
      {due === undefined ? 'Sin notificaciones'
        : due === 0 ? 'Todo al día'
        : <>Sin notificaciones, pero hay {due === 1 ? '1 pago o cobro' : `${due} pagos o cobros`} en los próximos 3 días.<div className="mt-3"><Link href="/calendario" onClick={onNavigate} className="font-semibold text-brand2 dark:text-lime">Ver calendario</Link></div></>}
    </div>
  )
}
