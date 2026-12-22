'use client'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/lib/api/client'
import { keys, send, unwrap } from '@/lib/api/queries'
import type { Category, Transaction } from '@/lib/api/types'
import { formFromTransaction, toTransactionBody } from '@/lib/tx-form'
import { kindOf } from '@/lib/transactions'

const UNDO_MS = 8000
const plural = (n: number) => (n === 1 ? '1 movimiento' : `${n} movimientos`)
const remove = (t: Transaction) => (kindOf(t) === 'transfer' && t.transferPairId
  ? send(api.DELETE('/api/v1/transactions/transfers/{transactionId}', { params: { path: { transactionId: t.id! } } }))
  : send(api.DELETE('/api/v1/transactions/{id}', { params: { path: { id: t.id! } } })))
const restore = (id: number) => send(api.POST('/api/v1/transactions/{id}/restore', { params: { path: { id } } }))

// Delete / duplicate with an undo toast. Deleting is a soft delete on the API, so Deshacer restores the very same rows.
export function useTxActions() {
  const qc = useQueryClient()
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: keys.transactions }), qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.dashboard }), qc.invalidateQueries({ queryKey: keys.loans })])
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : 'No se pudo completar la acción.')

  // Resolves true when at least one movement was deleted.
  async function deleteTxs(txs: Transaction[]): Promise<boolean> {
    // Both legs of a transfer can be selected: deleting one removes the pair, so the second call would fail.
    const queued = new Set<number>()
    const todo = txs.filter(t => {
      if (t.transferPairId && queued.has(t.transferPairId)) return false
      queued.add(t.id!)
      return true
    })
    const done: number[] = []
    let error: unknown
    for (const t of todo) {
      try { await remove(t); done.push(t.id!) } catch (e) { error = e; break }
    }
    await refresh()
    if (error) fail(error)
    if (!done.length) return false
    toast.success(`${plural(done.length)} eliminado${done.length === 1 ? '' : 's'}`, {
      duration: UNDO_MS,
      action: {
        label: 'Deshacer',
        onClick: () => void (async () => {
          try { for (const id of done) await restore(id) } catch (e) { fail(e) }
          await refresh()
        })(),
      },
    })
    return true
  }

  async function duplicateTx(t: Transaction): Promise<boolean> {
    try {
      const newId = await unwrap(api.POST('/api/v1/transactions/{id}/duplicate', { params: { path: { id: t.id! } } }))
      await refresh()
      // A duplicated transfer returns id 0: there is nothing to point an undo at.
      toast.success('Movimiento duplicado', newId
        ? { duration: UNDO_MS, action: { label: 'Deshacer', onClick: () => void remove({ id: newId }).then(refresh).catch(fail) } }
        : undefined)
      return true
    } catch (e) {
      fail(e)
      return false
    }
  }

  // Re-save each income/expense with another category or account. Transfers and adjustments keep both, so they are skipped,
  // and so is a movement whose kind does not fit the new category (an expense cannot become income without flipping its sign).
  async function retarget(txs: Transaction[], patch: { category?: Category; accountId?: number }): Promise<boolean> {
    const fits = (t: Transaction) => {
      const k = kindOf(t)
      if (k !== 'income' && k !== 'expense') return false
      return !patch.category || (patch.category.type === 'Income') === (k === 'income')
    }
    const todo = txs.filter(fits)
    const skipped = txs.length - todo.length
    const body = (t: Transaction, change?: typeof patch) => {
      const state = formFromTransaction(t, kindOf(t) as 'income' | 'expense')
      if (change?.accountId) state.accountId = String(change.accountId)
      if (change?.category) state.categoryId = String(change.category.id)
      return toTransactionBody(state, { merchantId: t.merchantId ?? null, category: (change?.category ?? t.category) as Category, original: t })
    }
    const put = (t: Transaction, b: ReturnType<typeof body>) => send(api.PUT('/api/v1/transactions/{id}', { params: { path: { id: t.id! } }, body: b }))
    const done: Transaction[] = []
    let error: unknown
    for (const t of todo) {
      try { await put(t, body(t, patch)); done.push(t) } catch (e) { error = e; break }
    }
    await refresh()
    if (error) fail(error)
    if (!done.length) {
      if (!error) toast.info('Las transferencias y los ajustes no se pueden mover así.')
      return false
    }
    const what = patch.category ? 'recategorizado' : 'movido'
    toast.success(`${plural(done.length)} ${what}${done.length === 1 ? '' : 's'}${patch.category ? '' : ' de cuenta'}${skipped ? ` · ${skipped} sin cambios` : ''}`, {
      duration: UNDO_MS,
      action: {
        label: 'Deshacer',
        onClick: () => void (async () => {
          try { for (const t of done) await put(t, body(t)) } catch (e) { fail(e) }
          await refresh()
        })(),
      },
    })
    return true
  }

  return { deleteTxs, duplicateTx, retarget }
}
