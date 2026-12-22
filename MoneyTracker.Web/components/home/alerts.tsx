'use client'
import { TriangleAlert } from 'lucide-react'
import { Card, Section } from '@/components/ui'
import { useDashboardAlerts } from '@/lib/api/dashboard'
import { cx } from '@/lib/cx'

// Nothing to show (or a failed request) must not leave an empty "Alertas" block on the home page.
export function Alerts() {
  const q = useDashboardAlerts()
  if (!q.data?.length) return null
  return (
    <Section title="Alertas">
      <ul className="flex flex-col gap-2">
        {q.data.map((a, i) => (
          <li key={`${a.type}-${a.accountName}-${i}`}>
            <Card className="p-4 flex items-start gap-3">
              <TriangleAlert size={18} className={cx('mt-0.5 shrink-0', a.isUrgent ? 'text-neg' : 'text-warn')} aria-hidden="true" />
              <div className="min-w-0"><div className="font-semibold text-[14px]">{a.accountName}</div><div className="text-mute text-[13px]">{a.message}</div></div>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  )
}
