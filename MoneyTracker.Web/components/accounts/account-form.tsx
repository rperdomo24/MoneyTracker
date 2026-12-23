'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, MoneyIn, PctIn, Select, Sheet, Switch } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { createAccount, updateAccount } from '@/lib/api/accounts'
import { ACCOUNT_ICONS } from '@/lib/api/icons'
import { keys } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { ACCOUNT_COLORS, ACCOUNT_TYPES, defaultColor, initialBalance, toBody, validateAccount, type AccountErrors, type AccountForm as Form } from '@/lib/accounts'
import { cx } from '@/lib/cx'

type Icon = NonNullable<Account['icon']>
const ICONS = Object.keys(ACCOUNT_ICONS) as Icon[]

export function AccountFormSheet({ account, close }: { account?: Account; close: () => void }) {
  const qc = useQueryClient()
  const creating = !account
  const initial: Form = {
    name: account?.name ?? '', type: account?.type && account.type !== 'None' ? account.type : 'Checking', bank: account?.bankName ?? '', cardName: account?.cardDisplayName ?? '', balance: '',
    limit: account?.creditLimit ? account.creditLimit.toFixed(2) : '', cut: account?.cutDay ? String(account.cutDay) : '', pay: account?.paymentDay ? String(account.paymentDay) : '',
    rate: account?.annualInterestRate != null ? String(account.annualInterestRate) : '', notes: account?.notes ?? '',
  }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [color, setColor] = useState(account?.color ?? defaultColor(initial.type))
  const [icon, setIcon] = useState<Icon>(account?.icon ?? (initial.type === 'Credit' ? 'CreditCard' : 'Wallet'))
  const [inNetWorth, setInNetWorth] = useState(account?.includeInNetWorth ?? true)
  const [hidden, setHidden] = useState(account?.isHidden ?? false)
  const [errors, setErrors] = useState<AccountErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<Form>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  const dirty = JSON.stringify(f) !== JSON.stringify(start) || color !== (account?.color ?? defaultColor(initial.type)) || icon !== (account?.icon ?? 'Wallet') || inNetWorth !== (account?.includeInNetWorth ?? true) || hidden !== (account?.isHidden ?? false)
  const [requestClose, discard] = useDirtyClose(dirty, close)
  const credit = f.type === 'Credit'

  async function save() {
    const found = validateAccount(f, creating)
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      const body = toBody(f, account, { color, icon, includeInNetWorth: inNetWorth, isHidden: hidden })
      if (account) await updateAccount(account.id!, body)
      else await createAccount(body, initialBalance(f))
      toast.success(account ? 'Cuenta actualizada' : 'Cuenta creada')
      await Promise.all([qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.dashboard }), qc.invalidateQueries({ queryKey: keys.transactions })])
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={account ? 'Editar cuenta' : 'Nueva cuenta'}
      footer={<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Nombre"><Input aria-label="Nombre" autoFocus value={f.name} maxLength={100} onChange={e => set({ name: e.target.value })} invalid={!!errors.name} /><Err>{errors.name}</Err></Field>
        <Field label="Tipo">
          <Select aria-label="Tipo" value={f.type} disabled={!creating} onChange={e => { const type = e.target.value as Form['type']; set({ type }); setIcon(type === 'Credit' ? 'CreditCard' : 'Wallet'); if (!account) setColor(defaultColor(type)) }}>{ACCOUNT_TYPES.filter(([v]) => v !== 'Bank' || f.type === 'Bank').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          {!creating && <p className="text-[12px] text-mute mt-1.5">El tipo no se puede cambiar después de crear la cuenta.</p>}
        </Field>
        <Field label="Banco (opcional)"><Input aria-label="Banco" value={f.bank} maxLength={100} onChange={e => set({ bank: e.target.value })} /></Field>
        {creating && <Field label={credit ? 'Deuda actual' : 'Saldo inicial'}><MoneyIn aria-label={credit ? 'Deuda actual' : 'Saldo inicial'} value={f.balance} onChange={balance => set({ balance })} invalid={!!errors.balance} /><Err>{errors.balance}</Err></Field>}
        {credit && (
          <>
            <Field label="Nombre de la tarjeta (opcional)"><Input aria-label="Nombre de la tarjeta" value={f.cardName} maxLength={150} placeholder="Visa Oro" onChange={e => set({ cardName: e.target.value })} /></Field>
            <Field label="Límite de crédito"><MoneyIn aria-label="Límite" value={f.limit} onChange={limit => set({ limit })} invalid={!!errors.limit} /><Err>{errors.limit}</Err></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Día de corte"><Input inputMode="numeric" aria-label="Día de corte" placeholder="15" value={f.cut} onChange={e => set({ cut: e.target.value })} invalid={!!errors.cut} /><Err>{errors.cut}</Err></Field>
              <Field label="Día de pago"><Input inputMode="numeric" aria-label="Día de pago" placeholder="5" value={f.pay} onChange={e => set({ pay: e.target.value })} invalid={!!errors.pay} /><Err>{errors.pay}</Err></Field>
            </div>
            <Field label="Interés anual (opcional)"><PctIn value={f.rate} onChange={rate => set({ rate })} invalid={!!errors.rate} /><Err>{errors.rate}</Err></Field>
          </>
        )}
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {ACCOUNT_COLORS.map(c => <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} style={{ background: c }} className={cx('w-9 h-9 rounded-full', color === c && 'ring-2 ring-offset-2 ring-ink ring-offset-bg')} />)}
          </div>
        </Field>
        <Field label="Ícono">
          <div className="flex flex-wrap gap-2">
            {ICONS.map(name => { const I = ACCOUNT_ICONS[name]; return <button key={name} type="button" aria-label={`Ícono ${name}`} aria-pressed={icon === name} onClick={() => setIcon(name)} className={cx('w-11 h-11 rounded-xl grid place-items-center', icon === name ? 'bg-brand text-white' : 'bg-soft hover:bg-line')}><I size={18} /></button> })}
          </div>
        </Field>
        <Field label="Nota (opcional)"><Input aria-label="Nota" value={f.notes} maxLength={255} onChange={e => set({ notes: e.target.value })} /></Field>
        <div className="flex items-center justify-between gap-3 font-semibold">Incluir en el balance global<Switch checked={inNetWorth} onChange={() => setInNetWorth(!inNetWorth)} label="Incluir en el balance global" /></div>
        {!creating && <div className="flex items-center justify-between gap-3 font-semibold">Ocultar de las listas<Switch checked={hidden} onChange={() => setHidden(!hidden)} label="Ocultar de las listas" /></div>}
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
