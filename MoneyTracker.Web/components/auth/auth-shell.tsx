import type { ReactNode } from 'react'
import { Card } from '@/components/ui'
import { BrandMark } from '@/components/ui/brand-mark'

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="min-h-dvh grid place-items-center p-4">
      <div className="w-full max-w-[400px]">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-2.5"><BrandMark size={44} /><span className="text-[20px] font-extrabold tracking-tight">MoneyTracker</span></div>
          <h1 className="text-[26px] font-extrabold tracking-tight mt-1">{title}</h1>
          {subtitle && <p className="text-mute mt-1">{subtitle}</p>}
        </div>
        <Card className="p-6">{children}</Card>
        {footer && <div className="text-center text-[14px] text-mute mt-4">{footer}</div>}
      </div>
    </main>
  )
}
