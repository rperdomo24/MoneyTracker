'use client'
import { Search } from 'lucide-react'
import { useEffect, useRef } from 'react'

// Takes focus as soon as the sheet opens, so the user can type right away.
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { const t = setTimeout(() => ref.current?.focus(), 60); return () => clearTimeout(t) }, [])
  return (
    <label className="relative block">
      <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-mute" aria-hidden="true" />
      <span className="sr-only">{placeholder}</span>
      <input ref={ref} type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full h-12 pl-11 pr-4 rounded-2xl bg-card shadow-card outline-none text-[16px] placeholder:text-mute" />
    </label>
  )
}
