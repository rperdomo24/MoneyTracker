'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, MoneyIn, Sheet } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { adjustBalance } from '@/lib/api/accounts'
import { keys } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'
import { money, parseMoney } from '@/lib/money'

// Sets the balance to what the bank says; the API records the difference as an adjustment movement.
export function AdjustBalanceSheet({ account, close }: { account: Account; close: () => void }) {
  const qc = useQueryClient()
  const credit = account.type === 'Credit'
  const current = account.currentBalance ?? 0
  const initial = { value: Math.abs(credit ? Math.max(0, -current) : current).toFixed(2), reason: '' }
  const [start] = useState(initial)
  const [f, setF] = useState(initial)
  const [error, setError] = useState('')
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [requestClose, discard] = useDirtyClose(JSON.stringify(f) !== JSON.stringify(start), close)

  // In cents, so 0.1 + 0.2 style leftovers never show.
  const typed = parseMoney(f.value)
  const diff = typed === null ? 0 : (Math.round((credit ? -Number(typed) : Number(typed)) * 100) - Math.round(current * 100)) / 100

  async function save() {
    const v = parseMoney(f.value)
    if (v === null) return setError(f.value.trim() ? 'Usa solo números, por ejemplo 100.00' : 'Escribe el saldo')
    const target = credit ? -Number(v) : Number(v)
    setBusy(true)
    try {
      await adjustBalance(account.id!, target, f.reason.trim() || null)
      toast.success('Saldo ajustado')
      await Promise.all([qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.dashboard }), qc.invalidateQueries({ queryKey: keys.transactions })])
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo ajustar el saldo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={`Ajustar saldo de ${account.name}`}
      footer={<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Ajustar</Btn>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <p className="text-[14px] text-mute">{credit ? 'Deuda' : 'Saldo'} actual: <span className="num font-bold text-ink">{money(credit ? Math.max(0, -current) : current)}</span>. Se crea un movimiento de ajuste por la diferencia.</p>
        <Field label={credit ? 'Deuda correcta' : 'Saldo correcto'}><MoneyIn aria-label={credit ? 'Deuda correcta' : 'Saldo correcto'} autoFocus value={f.value} onChange={value => { setF(s => ({ ...s, value })); setError(''); setServerError('') }} invalid={!!error} /><Err>{error}</Err></Field>
        <p className="text-[14px] text-mute min-h-[21px] -mt-3" role="status">{diff !== 0 && <>Se creará un ajuste de <span className="num font-bold text-ink">{money(diff, { sign: true })}</span>.</>}</p>
        <Field label="Motivo (opcional)"><Input aria-label="Motivo" value={f.reason} maxLength={200} onChange={e => setF(s => ({ ...s, reason: e.target.value }))} /></Field>
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
