'use client'
import { AlertTriangle, Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { cleanMoney } from '@/lib/money'

type InputProps = ComponentProps<'input'> & { invalid?: boolean }

// The ring keeps a field visible when it sits on a card of the same color.
export const Input = ({ className = '', invalid, type, ...p }: InputProps) => {
  const [shown, setShown] = useState(false)
  const password = type === 'password'
  const input = <input type={password && shown ? 'text' : type} className={cx(className.includes('w-auto') ? '' : 'w-full', 'h-12 px-4 rounded-2xl bg-card shadow-card outline-none text-[15px] placeholder:text-mute', invalid ? 'ring-2 ring-neg' : 'ring-1 ring-line', password && 'pr-12', className)} {...p} />
  if (!password) return input
  return (
    <div className="relative">
      {input}
      <button type="button" aria-label={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 grid place-items-center text-mute">{shown ? <EyeOff size={18} /> : <Eye size={18} />}</button>
    </div>
  )
}

export const Select = ({ className = '', ...p }: ComponentProps<'select'>) => (
  <select className={cx(className.includes('w-auto') ? '' : 'w-full', 'h-12 px-4 rounded-2xl bg-card shadow-card outline-none text-[15px] appearance-none', className)} {...p} />
)

export const Err = ({ children }: { children?: ReactNode }) =>
  children ? <p role="alert" className="text-neg text-[13px] font-semibold mt-1.5 flex items-center gap-1"><AlertTriangle size={14} />{children}</p> : null

type TextChange = Omit<InputProps, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void }

// Emits the raw text; validate with parseMoney() before sending.
export const MoneyIn = ({ value, onChange, placeholder = '0.00', invalid, ...p }: TextChange) => (
  <div className="relative">
    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-mute">$</span>
    <Input inputMode="decimal" value={value} onChange={e => onChange(cleanMoney(e.target.value))} placeholder={placeholder} invalid={invalid} className="pl-8 num text-right font-semibold" {...p} />
  </div>
)

// Emits the raw text; validate with parsePct().
export const PctIn = ({ value, onChange, invalid }: { value: string; onChange: (v: string) => void; invalid?: boolean }) => (
  <div className="flex items-center gap-2">
    <Input inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} placeholder="Ej. 5" invalid={invalid} className="flex-1 min-w-0 num text-right font-semibold" />
    <span className="font-bold text-mute" aria-hidden="true">%</span>
  </div>
)
