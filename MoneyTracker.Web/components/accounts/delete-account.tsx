'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Btn, Err, Field, Input, Sheet } from '@/components/ui'
import { api } from '@/lib/api/client'
import { send, unwrap } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'

// Deleting takes the account's movements with it and there is no way back in the app, so the name must be typed.
export function DeleteAccountSheet({ account, close, onDeleted }: { account: Account; close: () => void; onDeleted: () => void }) {
  const qc = useQueryClient()
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const count = useQuery({
    queryKey: ['account-delete-count', account.id],
    queryFn: () => unwrap(api.POST('/api/v1/transactions/search', { body: { timePeriod: 'AllTime', fromDate: null, toDate: null, accountIds: [account.id!], categoryIds: [], types: [], searchText: '' } })),
  }).data?.transactions?.length
  const match = typed.trim() === account.name.trim()

  async function remove() {
    if (!match || busy) return
    setBusy(true)
    try {
      await send(api.DELETE('/api/v1/accounts/{id}', { params: { path: { id: account.id! } } }))
      toast.success(`${account.name} eliminada`)
      onDeleted()
      // Movements in other accounts change too, so nothing cached can be trusted.
      await qc.invalidateQueries()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar.')
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title={`Eliminar ${account.name}`}
      footer={<Btn v="danger" disabled={!match || busy} onClick={() => void remove()} className="flex-1 sm:flex-none">Eliminar definitivamente</Btn>}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); void remove() }}>
        <p className="text-[14px]">Se elimina la cuenta {count === undefined ? 'y todos sus movimientos' : `y sus ${count} ${count === 1 ? 'movimiento' : 'movimientos'}`}. No se puede deshacer.</p>
        <p className="text-[14px] text-mute">Sus transferencias y pagos también se borran en las otras cuentas, así que sus saldos cambian. Revisa los recurrentes que usaban esta cuenta.</p>
        <p className="text-[14px] text-mute">Si solo ya no la usas, mejor ocúltala en “Configurar cuenta”: el historial se conserva.</p>
        <Field label={`Escribe “${account.name}” para confirmar`}><Input aria-label="Nombre de la cuenta" value={typed} onChange={e => { setTyped(e.target.value); setError('') }} autoComplete="off" /></Field>
        <Err>{error}</Err>
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
