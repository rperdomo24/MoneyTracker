'use client'
import { useLocalPref } from '@/lib/hooks/local-pref'
import { useDashboardWidgets } from '@/lib/api/dashboard'
import { ImportTray } from '@/components/tx/import-tray'
import { Alerts } from './alerts'
import { Async } from '@/components/ui'
import { BudgetCard } from './budget-card'
import { CardsStrip } from './cards-strip'
import { Hero } from './hero'
import { RecentCard } from './recent-card'
import { SpendCard } from './spend-card'
import { UpcomingCard } from './upcoming-card'

export function Home() {
  // Hiding amounts only affects this page; it is remembered on this device.
  const [hidden, setHidden] = useLocalPref('mt:hide-amounts', '0')
  const hide = hidden === '1'
  const widgets = useDashboardWidgets()
  return (
    <div className="flex flex-col gap-6">
      <Hero hide={hide} setHide={v => setHidden(v ? '1' : '0')} />
      <CardsStrip hide={hide} />
      <ImportTray />
      <Async query={widgets}>
        {w => (
          <div className="grid lg:grid-cols-5 gap-6">
            <SpendCard w={w} hide={hide} className="lg:col-span-3" />
            <BudgetCard w={w} hide={hide} className="lg:col-span-2" />
          </div>
        )}
      </Async>
      <div className="grid lg:grid-cols-5 gap-6">
        <RecentCard className="lg:col-span-3" />
        <div className="lg:col-span-2 flex flex-col gap-6"><UpcomingCard hide={hide} /><Alerts /></div>
      </div>
    </div>
  )
}
