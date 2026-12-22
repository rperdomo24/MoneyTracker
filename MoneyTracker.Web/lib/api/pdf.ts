import { GENERIC_ERROR, problemMessage } from './errors'

export type PdfFile = { blob: Blob; name: string }

// The API draws the PDF from criteria (server-side totals); the browser only keeps the bytes. Never stored on the server.
export async function fetchPdf(path: string, body: unknown): Promise<PdfFile> {
  let res: Response
  try {
    res = await fetch(`/api/mt${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error(GENERIC_ERROR)
  }
  if (!res.ok) throw new Error(await problemMessage(res))
  const disposition = res.headers.get('content-disposition') ?? ''
  const name = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1] ?? /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? 'documento.pdf'
  return { blob: await res.blob(), name: decodeURIComponent(name) }
}

export const exportTransactionsPdf = (body: { title?: string; filter?: unknown; ids?: number[] }) => fetchPdf('/api/v1/reports/transactions/export', body)
export const exportLoanStatementPdf = (contact: string) => fetchPdf('/api/v1/reports/loans/statement', { contact })
