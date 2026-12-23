'use client'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useTxForm } from '@/components/tx/tx-form-context'
import { Btn, Card, Section } from '@/components/ui'
import { useDashboardAlerts } from '@/lib/api/dashboard'
import { useAccounts } from '@/lib/api/queries'
import { cx } from '@/lib/cx'

// Nothing to show (or a failed request) must not leave an empty "Alertas" block on the home page.
export function Alerts() {
  const q = useDashboardAlerts()
  const accounts = useAccounts().data
  const { openNew } = useTxForm()
  if (!q.data?.length) return null
  // Alerts carry the account name only.
  const card = (name: string) => (Array.isArray(accounts) ? accounts : []).find(a => a.name === name)
  return (
    <Section title="Alertas">
      <ul className="flex flex-col gap-2">
        {q.data.map((a, i) => (
          <li key={`${a.type}-${a.accountName}-${i}`}>
            <Card className="p-4 flex items-start gap-3">
              {a.type === 'Healthy'
                ? <CircleCheck size={18} className="mt-0.5 shrink-0 text-pos" aria-hidden="true" />
                : <TriangleAlert size={18} className={cx('mt-0.5 shrink-0', a.isUrgent ? 'text-neg' : 'text-warn')} aria-hidden="true" />}
              <div className="flex-1 min-w-0"><div className="font-semibold text-[14px]">{a.accountName}</div><div className="text-mute text-[13px]">{a.message}</div></div>
              {a.type === 'CreditLimit' && !!a.amount && card(a.accountName) && <Btn size="sm" aria-label={`Pagar ${a.accountName}`} onClick={() => openNew('transfer', undefined, { toAccountId: card(a.accountName)!.id, amount: a.amount!.toFixed(2) })}>Pagar</Btn>}
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  )
}
