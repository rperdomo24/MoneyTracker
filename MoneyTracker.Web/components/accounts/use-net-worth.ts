'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { toggleNetWorth } from '@/lib/api/accounts'
import { keys } from '@/lib/api/queries'
import type { Account } from '@/lib/api/types'

// "Contar en el balance", shared by the panel and the account page: both read the same accounts query.
export function useNetWorthToggle() {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  async function toggle(a: Account) {
    const flip = async () => {
      setBusy(true)
      try {
        await toggleNetWorth(a.id!)
        await Promise.all([qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.dashboard })])
        return true
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'No se pudo cambiar la cuenta.')
        return false
      } finally {
        setBusy(false)
      }
    }
    if (await flip()) toast(`${a.name} ${a.includeInNetWorth ? 'ya no cuenta' : 'ahora cuenta'} en el balance`, { action: { label: 'Deshacer', onClick: () => void flip() } })
  }
  return { busy, toggle }
}
