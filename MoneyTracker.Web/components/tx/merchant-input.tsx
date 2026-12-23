'use client'
import { Input } from '@/components/ui'
import type { Merchant } from '@/lib/api/types'

const norm = (s: string) => s.trim().toLocaleLowerCase('es')

// `onPick` fires when an existing merchant is chosen: from a suggestion (`clicked`) or by typing its whole name.
export function MerchantInput({ value, onChange, onPick, merchants }: { value: string; onChange: (v: string) => void; onPick?: (name: string, clicked: boolean) => void; merchants: Merchant[] }) {
  const q = norm(value)
  const visible = merchants.filter(m => !m.isHidden)
  const exact = visible.find(m => norm(m.name ?? '') === q)
  const suggestions = q ? visible.filter(m => norm(m.name ?? '').includes(q) && norm(m.name ?? '') !== q).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es')).slice(0, 4) : []
  return (
    <div>
      <Input aria-label="Comercio" value={value} onChange={e => onChange(e.target.value)} onBlur={() => { if (exact?.name) onPick?.(exact.name, false) }} placeholder="Ej. Super Selectos" maxLength={100} />
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {suggestions.map(m => <button key={m.id} type="button" onClick={() => { onChange(m.name ?? ''); onPick?.(m.name ?? '', true) }} className="h-8 px-3 rounded-full bg-soft text-[13px] font-semibold">{m.name}</button>)}
        </div>
      )}
      {q && !exact && <p className="text-[12px] text-mute mt-1.5">Se creará el comercio “{value.trim()}”.</p>}
    </div>
  )
}
