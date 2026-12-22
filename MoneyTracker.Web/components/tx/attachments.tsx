'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Paperclip, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Btn, Err, IconBtn } from '@/components/ui'
import { ALLOWED_TYPES, attachmentUrl, checkFile, deleteAttachment, formatSize, listAttachments, MAX_ATTACHMENTS, uploadAttachment } from '@/lib/attachments'

// Receipts of a saved movement. They are sent right away (not with "Guardar"), so this only exists when editing.
export function Attachments({ transactionId }: { transactionId: number }) {
  const qc = useQueryClient()
  const key = ['attachments', transactionId]
  const list = useQuery({ queryKey: key, queryFn: () => listAttachments(transactionId) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const items = list.data ?? []

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await action(); await qc.invalidateQueries({ queryKey: key }) } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo completar la acción.') } finally { setBusy(false) }
  }
  function pick(files: FileList | null) {
    const file = files?.[0]
    if (input.current) input.current.value = ''
    if (!file) return
    const problem = checkFile(file, items.length)
    if (problem) return setError(problem)
    void run(() => uploadAttachment(transactionId, file))
  }

  return (
    <div className="space-y-2">
      {list.isError && <Err>{list.error.message}</Err>}
      {items.length > 0 && (
        <ul className="bg-card rounded-2xl divide-y divide-line">
          {items.map(a => (
            <li key={a.id} className="flex items-center gap-2 pl-3 pr-1 py-1">
              <Paperclip size={16} className="text-mute shrink-0" aria-hidden="true" />
              <a href={attachmentUrl(transactionId, a.id)} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0 truncate text-[14px] font-semibold hover:underline">{a.fileName}</a>
              <span className="text-mute text-[12px] shrink-0">{formatSize(a.fileSize)}</span>
              <IconBtn label={`Quitar ${a.fileName}`} disabled={busy} onClick={() => void run(() => deleteAttachment(transactionId, a.id))}><Trash2 size={17} /></IconBtn>
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" hidden accept={ALLOWED_TYPES.join(',')} aria-label="Elegir archivo" onChange={e => pick(e.target.files)} />
      <Btn size="sm" disabled={busy || list.isPending || items.length >= MAX_ATTACHMENTS} onClick={() => input.current?.click()}><Paperclip size={15} />Adjuntar archivo</Btn>
      <p className="text-mute text-[12px]">Imágenes o PDF, hasta 10 MB. Máximo {MAX_ATTACHMENTS} por movimiento.</p>
      <Err>{error}</Err>
    </div>
  )
}
