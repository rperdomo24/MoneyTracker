import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Attachments } from './attachments'

const fetchMock = vi.fn()
let stored: { id: number; transactionId: number; fileName: string; contentType: string; fileSize: number }[] = []
const file = { id: 1, transactionId: 42, fileName: 'recibo.pdf', contentType: 'application/pdf', fileSize: 2048 }

beforeEach(() => {
  stored = [file]
  fetchMock.mockReset()
  fetchMock.mockImplementation((_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') { stored = [...stored, { ...file, id: 2, fileName: 'foto.png', contentType: 'image/png' }]; return Promise.resolve(new Response(null, { status: 200 })) }
    if (init?.method === 'DELETE') { stored = []; return Promise.resolve(new Response(null, { status: 200 })) }
    return Promise.resolve(Response.json(stored))
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Attachments transactionId={42} /></QueryClientProvider>)

describe('Attachments', () => {
  it('lists files with a link to the content', async () => {
    wrap()
    const link = await screen.findByRole('link', { name: 'recibo.pdf' })
    expect(link).toHaveAttribute('href', '/api/mt/api/v1/transactions/42/attachments/1/content')
    expect(screen.getByText('2 KB')).toBeInTheDocument()
  })

  it('uploads a valid file as multipart and shows it', async () => {
    wrap()
    await screen.findByRole('link', { name: 'recibo.pdf' })
    await userEvent.upload(screen.getByLabelText('Elegir archivo'), new File(['x'], 'foto.png', { type: 'image/png' }))
    expect(await screen.findByRole('link', { name: 'foto.png' })).toBeInTheDocument()
    const post = fetchMock.mock.calls.find(c => c[1]?.method === 'POST')!
    expect(post[0]).toBe('/api/mt/api/v1/transactions/42/attachments')
    expect(post[1].body).toBeInstanceOf(FormData)
  })

  it('refuses an unsupported type without calling the API', async () => {
    wrap()
    await screen.findByRole('link', { name: 'recibo.pdf' })
    await userEvent.upload(screen.getByLabelText('Elegir archivo'), new File(['x'], 'nota.txt', { type: 'text/plain' }), { applyAccept: false })
    expect(await screen.findByRole('alert')).toHaveTextContent('Solo se aceptan imágenes o PDF.')
    expect(fetchMock.mock.calls.some(c => c[1]?.method === 'POST')).toBe(false)
  })

  it('shows the API error when the upload is rejected', async () => {
    wrap()
    await screen.findByRole('link', { name: 'recibo.pdf' })
    fetchMock.mockImplementationOnce(() => Promise.resolve(Response.json({ detail: 'File exceeds maximum size of 10 MB' }, { status: 400 })))
    await userEvent.upload(screen.getByLabelText('Elegir archivo'), new File(['x'], 'foto.png', { type: 'image/png' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El archivo supera el máximo de 10 MB.')
  })

  it('removes a file', async () => {
    wrap()
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar recibo.pdf' }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'recibo.pdf' })).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/mt/api/v1/transactions/42/attachments/1', { method: 'DELETE' })
  })
})
