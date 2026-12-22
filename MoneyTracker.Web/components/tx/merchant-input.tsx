'use client'
import { Input } from '@/components/ui'
import type { Merchant } from '@/lib/api/types'

const norm = (s: string) => s.trim().toLocaleLowerCase('es')

export function MerchantInput({ value, onChange, merchants }: { value: string; onChange: (v: string) => void; merchants: Merchant[] }) {
  const q = norm(value)
  const visible = merchants.filter(m => !m.isHidden)
  const exact = visible.some(m => norm(m.name ?? '') === q)
  const suggestions = q ? visible.filter(m => norm(m.name ?? '').includes(q) && norm(m.name ?? '') !== q).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es')).slice(0, 4) : []
  return (
    <div>
      <Input aria-label="Comercio" value={value} onChange={e => onChange(e.target.value)} placeholder="Ej. Super Selectos" maxLength={100} />
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {suggestions.map(m => <button key={m.id} type="button" onClick={() => onChange(m.name ?? '')} className="h-8 px-3 rounded-full bg-soft text-[13px] font-semibold">{m.name}</button>)}
        </div>
      )}
      {q && !exact && <p className="text-[12px] text-mute mt-1.5">Se creará el comercio “{value.trim()}”.</p>}
    </div>
  )
}
