import { GENERIC_ERROR, problemMessage } from './api/errors'

// Same limits as the API's TransactionAttachmentService; the API stays the authority, this only saves a round trip.
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const MAX_ATTACHMENTS = 5
export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp', 'application/pdf'] as const

export type AttachmentInfo = { id: number; transactionId: number; fileName: string; contentType: string | null; fileSize: number }

const base = (transactionId: number) => `/api/mt/api/v1/transactions/${transactionId}/attachments`
export const attachmentUrl = (transactionId: number, id: number) => `${base(transactionId)}/${id}/content`

export function checkFile(file: { type: string; size: number }, currentCount: number): string | null {
  if (currentCount >= MAX_ATTACHMENTS) return `Máximo ${MAX_ATTACHMENTS} adjuntos por movimiento.`
  if (!(ALLOWED_TYPES as readonly string[]).includes(file.type.toLowerCase())) return 'Solo se aceptan imágenes o PDF.'
  if (file.size > MAX_FILE_BYTES) return 'El archivo supera los 10 MB.'
  return null
}

const sizeFmt = new Intl.NumberFormat('es', { maximumFractionDigits: 1 })
export const formatSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${sizeFmt.format(bytes / 1024)} KB` : `${sizeFmt.format(bytes / 1024 / 1024)} MB`

async function ensureOk(res: Response): Promise<Response> {
  if (!res.ok) throw new Error(await problemMessage(res.clone()))
  return res
}

export async function listAttachments(transactionId: number): Promise<AttachmentInfo[]> {
  const res = await ensureOk(await fetch(base(transactionId)))
  const data: unknown = await res.json().catch(() => { throw new Error(GENERIC_ERROR) })
  return Array.isArray(data) ? (data as AttachmentInfo[]) : []
}

export async function uploadAttachment(transactionId: number, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  await ensureOk(await fetch(base(transactionId), { method: 'POST', body: form }))
}

export async function deleteAttachment(transactionId: number, id: number): Promise<void> {
  await ensureOk(await fetch(`${base(transactionId)}/${id}`, { method: 'DELETE' }))
}
