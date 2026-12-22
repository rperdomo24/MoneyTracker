import type { ReactNode } from 'react'

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <div className="text-[13px] font-semibold text-mute mb-2">{label}</div>
    {children}
  </div>
)
