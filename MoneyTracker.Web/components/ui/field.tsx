import type { ReactNode } from 'react'

// Only required fields are marked; inputs carry their own aria-label, so the asterisk is visual.
export const Required = () => <span className="text-neg" aria-hidden="true"> *</span>

export const Field = ({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) => (
  <div>
    <div className="text-[13px] font-semibold text-mute mb-2">{label}{required && <Required />}</div>
    {children}
  </div>
)
