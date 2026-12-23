'use client'
import { Paperclip, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Err, Field, IconBtn, Select } from '@/components/ui'
import { addContribution, useGoals } from '@/lib/api/goals'
import { addPayment, useLoans } from '@/lib/api/loans'
import { ALLOWED_TYPES, checkFile, formatSize, MAX_ATTACHMENTS, uploadAttachment } from '@/lib/attachments'

// What goes with a movement that does not exist yet: files and what it pays. Sent once it has an id.
export type Extras = { files: File[]; link: string }
export const NO_EXTRAS: Extras = { files: [], link: '' }

// Returns what could not be saved, or '' when everything was.
export async function saveExtras(id: number, { files, link }: Extras, tx: { amount?: number; date?: string }): Promise<string> {
  if (!files.length && !link) return ''
  if (!id) return 'no se pudieron guardar los adjuntos ni el vínculo. Agrégalos editándolo.'
  try {
    for (const file of files) await uploadAttachment(id, file)
    const [kind, target] = link.split(':')
    const amount = Math.abs(tx.amount ?? 0)
    if (kind === 'goal') await addContribution({ goalId: Number(target), amount, date: tx.date!, notes: null, linkedTransactionId: id })
    if (kind === 'loan') await addPayment({ loanId: Number(target), amount, date: tx.date!, notes: null, transactionId: id })
    return ''
  } catch (e) {
    return `falta un adjunto o el vínculo: ${e instanceof Error ? e.message : 'inténtalo de nuevo.'}`
  }
}

type Props = { value: Extras; onChange: (v: Extras) => void }

// Receipts are frequent: a clip next to the amount, never folded away.
export function AttachNew({ value, onChange }: Props) {
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function pick(list: FileList | null) {
    const file = list?.[0]
    if (input.current) input.current.value = ''
    if (!file) return
    const problem = checkFile(file, value.files.length)
    setError(problem ?? '')
    if (!problem) onChange({ ...value, files: [...value.files, file] })
  }
  return (
    <>
      <div className="flex justify-center">
        <input ref={input} type="file" hidden accept={ALLOWED_TYPES.join(',')} aria-label="Elegir archivo" onChange={e => pick(e.target.files)} />
        <button type="button" disabled={value.files.length >= MAX_ATTACHMENTS} onClick={() => input.current?.click()} className="h-10 px-4 rounded-full bg-soft text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">
          <Paperclip size={16} aria-hidden="true" />Adjuntar recibo
        </button>
      </div>
      {value.files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="flex items-center gap-2 pl-3 pr-1 py-1 mt-2 bg-card rounded-2xl">
          <Paperclip size={16} className="text-mute shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0 truncate text-[14px] font-semibold">{f.name}</span>
          <span className="text-mute text-[12px] shrink-0">{formatSize(f.size)}</span>
          <IconBtn label={`Quitar ${f.name}`} onClick={() => onChange({ ...value, files: value.files.filter((_, j) => j !== i) })}><X size={17} /></IconBtn>
        </div>
      ))}
      <div className="text-center"><Err>{error}</Err></div>
    </>
  )
}

export function LinkPick({ value, onChange, income }: Props & { income: boolean }) {
  const goals = useGoals().data
  const loans = useLoans().data
  const openGoals = (Array.isArray(goals) ? goals : []).filter(g => !g.isCompleted)
  const openLoans = income ? (Array.isArray(loans) ? loans : []).filter(l => l.status === 'Active' && l.balance > 0) : []
  if (!openGoals.length && !openLoans.length) return null
  return (
    <Field label="Vincular a…">
      <Select aria-label="Vincular a" value={value.link} onChange={e => onChange({ ...value, link: e.target.value })}>
        <option value="">Nada</option>
        {openGoals.length > 0 && <optgroup label="Meta (aporte)">{openGoals.map(g => <option key={g.id} value={`goal:${g.id}`}>{g.name}</option>)}</optgroup>}
        {openLoans.length > 0 && <optgroup label="Cobro de préstamo">{openLoans.map(l => <option key={l.id} value={`loan:${l.id}`}>{l.contactName}</option>)}</optgroup>}
      </Select>
    </Field>
  )
}
