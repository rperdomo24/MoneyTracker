'use client'
import { PanelRight, PanelRightClose, Wallet } from 'lucide-react'
import { Btn, IconBtn, Sheet } from '@/components/ui'

// The account list itself arrives with the Movimientos phase (/accounts); the frame is final.
function Content() {
  return (
    <div className="text-center text-mute py-12">
      <Wallet className="mx-auto mb-3" />
      Aquí verás tus cuentas y tarjetas.
    </div>
  )
}

export function AccountsDock({ onUnpin }: { onUnpin: () => void }) {
  return (
    <aside aria-label="Mis cuentas" className="hidden xl:flex fixed inset-y-0 right-0 w-[360px] flex-col bg-bg border-l border-line z-20">
      <div className="flex items-center justify-between px-5 pt-6 pb-3">
        <h2 className="text-[18px] font-bold tracking-tight">Mis cuentas</h2>
        <IconBtn label="Desfijar panel" onClick={onUnpin}><PanelRightClose size={19} /></IconBtn>
      </div>
      <div className="flex-1 overflow-y-auto px-5 pb-8"><Content /></div>
    </aside>
  )
}

export function AccountsDrawer({ open, onOpenChange, onPin }: { open: boolean; onOpenChange: (o: boolean) => void; onPin: () => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Mis cuentas">
      <div className="hidden xl:flex justify-end -mt-2 mb-3">
        <Btn size="sm" onClick={() => { onOpenChange(false); onPin() }}><PanelRight size={15} />Fijar al lado</Btn>
      </div>
      <Content />
    </Sheet>
  )
}
