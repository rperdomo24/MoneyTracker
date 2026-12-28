'use client'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Transaction } from '@/lib/api/types'
import type { TxType } from '@/lib/tx-form'
import { TxDetailSheet } from './tx-detail'
import { SmsImportSheet } from './sms-import'
import { TxFormSheet, type FormRequest } from './tx-form-sheet'

type Preset = Pick<FormRequest, 'toAccountId' | 'amount' | 'prefill' | 'recurring' | 'onSaved' | 'askAccount'>
type Ctx = { openNew: (type?: TxType, accountId?: number, preset?: Preset) => void; openEdit: (tx: Transaction) => void; openDetail: (tx: Transaction) => void; openSms: () => void }
const TxFormContext = createContext<Ctx | null>(null)

export function useTxForm(): Ctx {
  const c = useContext(TxFormContext)
  if (!c) throw new Error('useTxForm must be used inside <TxFormProvider>')
  return c
}

// One form instance for the whole app: FAB, sidebar, ⌘K and list rows all open it from here.
export function TxFormProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<(FormRequest & { n: number }) | null>(null)
  const [detail, setDetail] = useState<Transaction | null>(null)
  const [sms, setSms] = useState(false)
  const value = useMemo<Ctx>(() => ({
    openNew: (type, accountId, preset) => setReq(r => ({ type, accountId, ...preset, n: (r?.n ?? 0) + 1 })),
    openEdit: tx => setReq(r => ({ tx, n: (r?.n ?? 0) + 1 })),
    openDetail: setDetail,
    openSms: () => setSms(true),
  }), [])
  return (
    <TxFormContext.Provider value={value}>
      {children}
      {/* key: every open starts from a fresh form state */}
      {detail && <TxDetailSheet key={detail.id} tx={detail} close={() => setDetail(null)} onEdit={() => { setReq(r => ({ tx: detail, n: (r?.n ?? 0) + 1 })); setDetail(null) }} />}
      {sms && <SmsImportSheet close={() => setSms(false)} openNew={value.openNew} />}
      {req && <TxFormSheet key={req.n} request={req} close={() => setReq(null)} />}
    </TxFormContext.Provider>
  )
}
