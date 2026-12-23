'use client'
import { ChevronRight, Pencil, Plus, Scale } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Async, Avatar, Btn, Card, IconBtn, Pill, Section } from '@/components/ui'
import { defaultColor, panelGroups, typeName } from '@/lib/accounts'
import { useBenefits } from '@/lib/api/benefits'
import { ACCOUNT_ICONS, FALLBACK_ACCOUNT_ICON } from '@/lib/api/icons'
import { useAccounts } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { money } from '@/lib/money'
import { AccountFormSheet } from './account-form'
import { AdjustBalanceSheet } from './adjust-balance'
import { CardWallet } from './card-wallet'

type Sheet = { kind: 'form'; account?: Account } | { kind: 'adjust'; account: Account } | null

function AccountRow({ a, onEdit, onAdjust }: { a: Account; onEdit: () => void; onAdjust: () => void }) {
  const Icon = (a.icon && ACCOUNT_ICONS[a.icon]) || FALLBACK_ACCOUNT_ICON
  const balance = a.currentBalance ?? 0
  const sub = [a.bankName || typeName(a.type), !a.includeInNetWorth && 'fuera del balance', a.isHidden && 'oculta'].filter(Boolean).join(' · ')
  return (
    <div className={cx('flex items-center rounded-2xl hover:bg-soft/60', (a.isHidden || !a.includeInNetWorth) && 'opacity-60')}>
      <Link href={`/cuentas/${a.id}`} aria-label={`Ver ${a.name}`} className="flex items-center gap-3 p-3 flex-1 min-w-0">
        <Avatar size={44} color={a.color || defaultColor(a.type)} icon={<Icon size={20} />} />
        <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{a.name}</span><span className="block text-mute text-[13px] truncate">{sub}</span></span>
        <span className="text-right"><span className={cx('num font-bold block', balance < 0 && 'text-neg')}>{money(balance)}</span>{a.isOverLimit && <Pill tone="neg">Sobre el límite</Pill>}</span>
        <ChevronRight size={18} className="text-mute shrink-0 hidden sm:block" aria-hidden="true" />
      </Link>
      <IconBtn label={`Editar ${a.name}`} onClick={onEdit}><Pencil size={16} /></IconBtn>
      <IconBtn label={`Ajustar saldo de ${a.name}`} onClick={onAdjust}><Scale size={16} /></IconBtn>
    </div>
  )
}

export function Cuentas() {
  const query = useAccounts()
  const benefits = useBenefits()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [showHidden, setShowHidden] = useState(false)
  return (
    <div className="flex flex-col gap-8">
      <div className="flex justify-end -mb-4"><Btn size="sm" v="primary" onClick={() => setSheet({ kind: 'form' })}><Plus size={15} />Cuenta</Btn></div>
      <Async query={query}>
        {all => {
          if (!all.length) return <Card className="p-8 text-center text-mute">Aún no tienes cuentas. Crea la primera con el botón de arriba.</Card>
          const byName = [...all].sort((a, b) => a.name.localeCompare(b.name, 'es'))
          const cards = byName.filter(a => a.type === 'Credit' && !a.isHidden)
          const others = byName.filter(a => !cards.includes(a) && !a.isHidden)
          const hidden = byName.filter(a => a.isHidden)
          const edit = (a: Account) => setSheet({ kind: 'form', account: a })
          const adjust = (a: Account) => setSheet({ kind: 'adjust', account: a })
          return (
            <>
              <div className={cards.length ? 'grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-6 items-start' : ''}>
                {cards.length > 0 && <div className="lg:sticky lg:top-4"><CardWallet cards={cards} benefits={benefits.data ?? []} onEdit={edit} onAdjust={adjust} /></div>}
                <div className="flex flex-col gap-6">
                  {panelGroups(others, 'all').map(g => (
                    <Section key={g.title} title={g.title} action={<span className="num text-[14px] font-semibold text-mute">{money(g.subtotal)}</span>}>
                      <Card className="p-1.5">{g.list.map(a => <AccountRow key={a.id} a={a} onEdit={() => edit(a)} onAdjust={() => adjust(a)} />)}</Card>
                    </Section>
                  ))}
                  {hidden.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <button type="button" aria-expanded={showHidden} onClick={() => setShowHidden(!showHidden)} className="self-start text-[13px] font-semibold text-brand2 dark:text-lime">
                        {hidden.length === 1 ? '1 cuenta oculta' : `${hidden.length} cuentas ocultas`}
                      </button>
                      {showHidden && <Card className="p-1.5">{hidden.map(a => <AccountRow key={a.id} a={a} onEdit={() => edit(a)} onAdjust={() => adjust(a)} />)}</Card>}
                    </div>
                  )}
                </div>
              </div>
            </>
          )
        }}
      </Async>
      {sheet?.kind === 'form' && <AccountFormSheet key={sheet.account?.id ?? 'new'} account={sheet.account} close={() => setSheet(null)} />}
      {sheet?.kind === 'adjust' && <AdjustBalanceSheet key={sheet.account.id} account={sheet.account} close={() => setSheet(null)} />}
    </div>
  )
}
