'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { useTheme } from '@/components/theme/use-theme'
import { useLocalPref } from '@/lib/hooks/local-pref'
import { cx } from '@/lib/cx'
import { AccountsDock, AccountsDrawer } from './accounts-panel'
import { CommandMenu } from './command-menu'
import { Fab } from './fab'
import { MoreSheet } from './more-sheet'
import { NotificationsSheet } from './notifications-sheet'
import { useTxForm, TxFormProvider } from '@/components/tx/tx-form-context'
import { QUICK_ACTIONS, type QuickAction } from './quick-actions'
import { ShellContext } from './shell-context'
import { Sidebar } from './sidebar'
import { TabBar } from './tab-bar'
import { TopBar } from './top-bar'

export function AppShell({ children }: { children: ReactNode }) {
  return <TxFormProvider><ShellBody>{children}</ShellBody></TxFormProvider>
}

function ShellBody({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [theme] = useTheme()
  const [pinnedRaw, setPinnedRaw] = useLocalPref('mt:pinned', '1')
  const pinned = pinnedRaw !== '0'
  const [hidden] = useLocalPref('mt:hide-amounts', '0')
  // On <html> so it also reaches sheets and dialogs, which render outside this tree.
  useEffect(() => { document.documentElement.classList.toggle('privacy', hidden === '1') }, [hidden])
  const [drawer, setDrawer] = useState(false)
  const [notif, setNotif] = useState(false)
  const [search, setSearch] = useState(false)
  const [more, setMore] = useState(false)
  const [fab, setFab] = useState(false)
  const { openNew, openSms } = useTxForm()
  const go = (href: string) => router.push(href)
  const run = (a: QuickAction) => a.run({ go, openForm: openNew, openSms })
  const newMovement = () => run(QUICK_ACTIONS[0]!)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(s => !s) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <ShellContext.Provider value={{ pinned, setPinned: v => setPinnedRaw(v ? '1' : '0'), openAccounts: () => setDrawer(true), openNotifications: () => setNotif(true), openSearch: () => setSearch(true) }}>
      <Sidebar onNew={newMovement} />
      {pinned && <AccountsDock onUnpin={() => setPinnedRaw('0')} />}
      <div className={cx('lg:pl-[248px]', pinned && 'xl:pr-[360px]')}>
        <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8 pb-28 lg:pb-12">
          <TopBar />
          <main>{children}</main>
        </div>
      </div>
      <TabBar onNew={newMovement} onMore={() => setMore(true)} />
      <Fab pinned={pinned} open={fab} setOpen={setFab} run={run} />
      <AccountsDrawer open={drawer} onOpenChange={setDrawer} onPin={() => setPinnedRaw('1')} />
      <NotificationsSheet open={notif} onOpenChange={setNotif} />
      <MoreSheet open={more} onOpenChange={setMore} />
      <CommandMenu open={search} onOpenChange={setSearch} go={go} run={run} />
      <Toaster theme={theme} position="bottom-center" toastOptions={{ classNames: { toast: '!bg-card !text-ink !rounded-2xl !shadow-pop !border-0 !font-sans' } }} />
    </ShellContext.Provider>
  )
}
