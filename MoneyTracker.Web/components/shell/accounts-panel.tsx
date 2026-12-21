'use client'
import { PanelRight, PanelRightClose } from 'lucide-react'
import { AccountsList } from '@/components/accounts/accounts-list'
import { Btn, IconBtn, Sheet } from '@/components/ui'

export function AccountsDock({ onUnpin }: { onUnpin: () => void }) {
  return (
    <aside aria-label="Mis cuentas" className="hidden xl:flex fixed inset-y-0 right-0 w-[360px] flex-col bg-bg border-l border-line z-20">
      <div className="flex items-center justify-between px-5 pt-6 pb-3">
        <h2 className="text-[18px] font-bold tracking-tight">Mis cuentas</h2>
        <IconBtn label="Desfijar panel" onClick={onUnpin}><PanelRightClose size={19} /></IconBtn>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-8"><AccountsList /></div>
    </aside>
  )
}

export function AccountsDrawer({ open, onOpenChange, onPin }: { open: boolean; onOpenChange: (o: boolean) => void; onPin: () => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Mis cuentas">
      <div className="hidden xl:flex justify-end -mt-2 mb-3">
        <Btn size="sm" onClick={() => { onOpenChange(false); onPin() }}><PanelRight size={15} />Fijar al lado</Btn>
      </div>
      <AccountsList onNavigate={() => onOpenChange(false)} />
    </Sheet>
  )
}
