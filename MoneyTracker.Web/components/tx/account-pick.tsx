'use client'
import { Check, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AccountFormSheet } from '@/components/accounts/account-form'
import { Avatar, Btn, Card, Sheet } from '@/components/ui'
import { defaultColor, typeName } from '@/lib/accounts'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import type { Account } from '@/lib/api/types'
import type { Usage } from '@/lib/api/usage'
import { cx } from '@/lib/cx'
import { money } from '@/lib/money'
import { ACCOUNT_GROUPS, accountPool, quickAccounts, searchAccounts, topAccounts } from '@/lib/pickers'
import { SearchBox } from './search-box'

function Row({ a, selected, onPick }: { a: Account; selected: boolean; onPick: () => void }) {
  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const balance = a.currentBalance ?? 0
  return (
    <button type="button" onClick={onPick} aria-pressed={selected} className={cx('w-full flex items-center gap-3 p-2.5 rounded-2xl text-left', selected ? 'bg-brand2/10' : 'hover:bg-soft/70')}>
      <Avatar size={38} color={a.color || defaultColor(a.type)} icon={<Icon size={17} />} />
      <span className="flex-1 min-w-0"><span className="block font-semibold text-[15px] truncate">{a.name}</span><span className="block text-mute text-[12px] truncate">{a.bankName || typeName(a.type)}</span></span>
      <span className={cx('num font-semibold text-[14px]', balance < 0 && 'text-neg')}>{money(balance)}</span>
      {selected && <Check size={18} className="text-brand2" aria-hidden="true" />}
    </button>
  )
}

// One button with the chosen account; tapping it opens a searchable list: most used, then grouped by type with balances.
export function AccountPick({ value, onChange, accounts, usage, exclude, placeholder = 'Elige una cuenta', label }: {
  value: string; onChange: (id: string) => void; accounts: Account[]; usage: Usage; exclude?: string; placeholder?: string; label: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const chosen = accounts.find(a => String(a.id) === value)
  const pool = accountPool(accounts, { exclude: exclude, q, selected: value })
  const used = !q ? topAccounts(pool.filter(a => (usage[String(a.id)] ?? 0) > 0), usage, 4) : []
  const pick = (id: string) => { onChange(id); setOpen(false); setQ('') }
  const [creating, setCreating] = useState(false)
  const wantNew = useRef(false)
  const none = !accounts.some(a => !a.isHidden)
  // The first account created from here ends up selected.
  useEffect(() => {
    if (wantNew.current && accounts[0]?.id) { wantNew.current = false; onChange(String(accounts[0].id)) }
  }, [accounts, onChange])
  const row = (a: Account) => <Row key={a.id} a={a} selected={String(a.id) === value} onPick={() => pick(String(a.id))} />
  const Icon = (chosen?.icon && ACCOUNT_ICONS[chosen.icon]) || FALLBACK_ACCOUNT_ICON
  const balance = chosen?.currentBalance ?? 0
  return (
    <>
      <button type="button" aria-label={label} onClick={() => setOpen(true)} className="w-full flex items-center gap-3 p-3 rounded-2xl bg-card shadow-card text-left hover:ring-2 hover:ring-brand2/20">
        {chosen
          ? (<><Avatar size={40} color={chosen.color || defaultColor(chosen.type)} icon={<Icon size={18} />} /><span className="flex-1 min-w-0"><span className="block font-semibold truncate">{chosen.name}</span><span className={cx('num block text-[13px]', balance < 0 ? 'text-neg' : 'text-mute')}>{money(balance)}</span></span></>)
          : <span className="flex-1 text-mute">{placeholder}</span>}
        <span className="text-[13px] font-semibold text-brand2">Cambiar</span><ChevronRight size={18} className="text-mute" aria-hidden="true" />
      </button>
      <Sheet open={open} onOpenChange={o => { setOpen(o); if (!o) setQ('') }} title="Elegir cuenta">
        {none ? (
          <div className="text-center py-10">
            <p className="text-mute mb-4">Aún no tienes cuentas.</p>
            <Btn v="primary" onClick={() => { setOpen(false); setCreating(true); wantNew.current = true }}>Crear cuenta</Btn>
          </div>
        ) : <>
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o banco" />
        {q ? (
          <Card className="p-1.5 mt-4">{(() => { const hits = searchAccounts(pool, q); return hits.length ? hits.map(row) : <p className="p-4 text-mute text-center">Ninguna cuenta coincide con “{q}”</p> })()}</Card>
        ) : (
          <>
            {used.length > 0 && <><div className="text-[13px] font-semibold text-mute mt-5 mb-2 px-1">Más usadas</div><Card className="p-1.5">{used.map(row)}</Card></>}
            {ACCOUNT_GROUPS.map(([title, test]) => {
              const list = pool.filter(test).sort((a, b) => a.name.localeCompare(b.name, 'es'))
              return list.length ? <div key={title}><div className="text-[13px] font-semibold text-mute mt-5 mb-2 px-1">{title} · {list.length}</div><Card className="p-1.5">{list.map(row)}</Card></div> : null
            })}
          </>
        )}
        </>}
      </Sheet>
      {creating && <AccountFormSheet close={() => setCreating(false)} />}
    </>
  )
}

// The three most used accounts as one-tap shortcuts under the picker.
export function QuickAccounts({ value, onChange, accounts, usage }: { value: string; onChange: (id: string) => void; accounts: Account[]; usage: Usage }) {
  const list = quickAccounts(accounts, usage, value)
  if (!list.length) return null
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {list.map(a => <button key={a.id} type="button" onClick={() => onChange(String(a.id))} className="h-8 px-3 rounded-full bg-soft text-[13px] font-semibold hover:bg-line truncate max-w-[180px]">{a.name}</button>)}
    </div>
  )
}
