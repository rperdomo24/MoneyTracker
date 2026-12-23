'use client'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Amount, Btn, Card, Pill, Sheet } from '@/components/ui'
import type { Transaction } from '@/lib/api/types'
import { fdate } from '@/lib/dates'
import { isOutgoing, kindOf, txDay, txTitle } from '@/lib/transactions'
import { ownTitle } from '@/lib/tx-form'
import { systemName } from '@/lib/system-names'
import { TxIcon } from './tx-icon'
import { useTxActions } from './use-tx-actions'

// Read-only summary a row opens first; editing is one more tap. Adjustments can be seen but never changed from here.
export function TxDetailSheet({ tx, close, onEdit }: { tx: Transaction; close: () => void; onEdit: () => void }) {
  const { deleteTxs, duplicateTx } = useTxActions()
  const [busy, setBusy] = useState(false)
  const kind = kindOf(tx)
  const rows = [
    [kind === 'transfer' ? (isOutgoing(tx) ? 'Desde' : 'Hacia') : 'Cuenta', tx.account?.name],
    kind === 'expense' || kind === 'income' ? ['Categoría', tx.category?.name && systemName(tx.category.name)] : null,
    kind === 'expense' || kind === 'income' ? ['Descripción', ownTitle(tx)] : null,
    ['Nota', tx.description],
  ].filter((r): r is [string, string] => !!r && !!r[1])
  async function act(task: () => Promise<boolean>) {
    setBusy(true)
    const done = await task()
    setBusy(false)
    if (done) close()
  }
  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title="Movimiento"
      footer={kind === 'adjustment' ? undefined : (
        <>
          <Btn v="ghost" className="text-neg" disabled={busy} onClick={() => void act(() => deleteTxs([tx]))}><Trash2 size={17} />Eliminar</Btn>
          <Btn disabled={busy} onClick={() => void act(() => duplicateTx(tx))}><Copy size={17} />Duplicar</Btn>
          <Btn v="primary" disabled={busy} onClick={onEdit}><Pencil size={17} />Editar</Btn>
        </>
      )}>
      <div className="flex flex-col items-center text-center gap-2">
        <TxIcon t={tx} size={64} />
        <div className="font-bold text-[18px] mt-1">{txTitle(tx)}</div>
        <Amount value={tx.amount ?? 0} type={kind} className="text-[40px] font-extrabold tracking-tight" />
        <Pill>{fdate(txDay(tx), { weekday: 'long', day: 'numeric', month: 'long' })}</Pill>
      </div>
      <Card className="mt-6 divide-y divide-line">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-4 py-3.5 text-[14px]"><span className="text-mute">{k}</span><span className="font-semibold text-right">{v}</span></div>)}
      </Card>
    </Sheet>
  )
}
