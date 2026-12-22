import { afterEach, describe, expect, it, vi } from 'vitest'
import { exportLoanStatementPdf, exportTransactionsPdf } from './pdf'

afterEach(() => vi.unstubAllGlobals())

describe('fetchPdf', () => {
  it('posts the criteria and returns the bytes with the server file name', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('%PDF', { headers: { 'content-disposition': "attachment; filename=movimientos_2026-12-01_a_2026-12-21.pdf; filename*=UTF-8''movimientos_2026-12-01_a_2026-12-21.pdf" } }))
    vi.stubGlobal('fetch', fetchMock)
    const f = await exportTransactionsPdf({ ids: [1, 2] })
    expect(fetchMock).toHaveBeenCalledWith('/api/mt/api/v1/reports/transactions/export', expect.objectContaining({ method: 'POST', body: JSON.stringify({ ids: [1, 2] }) }))
    expect(f.name).toBe('movimientos_2026-12-01_a_2026-12-21.pdf')
    expect(await f.blob.text()).toBe('%PDF')
  })

  it('surfaces the API problem message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ detail: 'The requested record was not found.' }, { status: 404 })))
    await expect(exportLoanStatementPdf('Juan')).rejects.toThrow('No se encontró el registro')
  })

  it('falls back to a generic error when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await expect(exportLoanStatementPdf('Juan')).rejects.toThrow('Algo salió mal')
  })
})
