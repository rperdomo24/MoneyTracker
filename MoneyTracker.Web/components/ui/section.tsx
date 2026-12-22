import type { ReactNode } from 'react'

export const Section = ({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={className}>
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
      {action}
    </div>
    {children}
  </section>
)
