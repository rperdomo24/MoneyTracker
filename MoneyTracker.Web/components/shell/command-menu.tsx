'use client'
import * as D from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAccounts } from '@/lib/api/queries'
import { NAV } from '@/lib/nav'
import { useQuickActions, type QuickAction } from './quick-actions'

const GROUP = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-[12px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-mute'

export function CommandMenu({ open, onOpenChange, go, run: runAction }: { open: boolean; onOpenChange: (o: boolean) => void; go: (href: string) => void; run: (a: QuickAction) => void }) {
  const actions = useQuickActions()
  const accounts = (useAccounts().data ?? []).filter(a => !a.isHidden)
  const run = (f: () => void) => { onOpenChange(false); setTimeout(f, 10) }
  const Item = ({ value, onSelect, children }: { value: string; onSelect: () => void; children: ReactNode }) => (
    <Command.Item value={value} onSelect={() => run(onSelect)} className="flex items-center gap-3 px-3 h-11 rounded-xl text-[14px] cursor-pointer data-[selected=true]:bg-soft">{children}</Command.Item>
  )
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="overlay fixed inset-0 z-50 bg-black/40" />
        <D.Content aria-describedby={undefined} className="fixed z-50 left-1/2 top-[12vh] -translate-x-1/2 w-[min(560px,94vw)] bg-card rounded-3xl shadow-pop overflow-hidden">
          <D.Title className="sr-only">Buscar</D.Title>
          <Command label="Buscar" className="flex flex-col">
            <div className="flex items-center gap-3 px-5 border-b border-line">
              <Search size={18} className="text-mute" />
              <Command.Input autoFocus placeholder="Busca o escribe una acción…" className="h-14 flex-1 bg-transparent outline-none focus-visible:outline-none text-[16px]" />
            </div>
            <Command.List className="max-h-[56vh] overflow-y-auto p-2">
              <Command.Empty className="p-6 text-center text-mute">Sin resultados</Command.Empty>
              <Command.Group heading="Acciones" className={GROUP}>
                {actions.map(a => <Item key={a.key} value={a.label} onSelect={() => runAction(a)}><a.icon size={17} />{a.label}</Item>)}
              </Command.Group>
              {accounts.length > 0 && (
                <Command.Group heading="Cuentas" className={GROUP}>
                  {accounts.map(a => <Item key={a.id} value={`cuenta ${a.name} ${a.bankName ?? ''}`} onSelect={() => go(`/cuentas/${a.id}`)}>{a.name}</Item>)}
                </Command.Group>
              )}
              <Command.Group heading="Ir a" className={GROUP}>
                {NAV.map(i => <Item key={i.key} value={`ir ${i.label}`} onSelect={() => go(i.href)}><i.icon size={17} />{i.label}</Item>)}
              </Command.Group>
            </Command.List>
          </Command>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
