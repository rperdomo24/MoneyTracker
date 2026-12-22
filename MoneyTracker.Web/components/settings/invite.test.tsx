import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Invitar } from './invite'

const post = vi.fn()
const get = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { POST: (...a: unknown[]) => post(...a), GET: (...a: unknown[]) => get(...a) } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

// Like openapi-fetch: a successful body is already consumed and comes parsed in data.
const reply = async (status: number, body: unknown) => {
  const response = new Response(JSON.stringify(body), { status })
  return status < 300 ? { data: await response.json(), response } : { response }
}
const view = () => render(<QueryClientProvider client={new QueryClient()}><Invitar /></QueryClientProvider>)
const submit = async () => {
  await userEvent.type(screen.getByLabelText('Correo'), 'a@b.co')
  await userEvent.click(screen.getByRole('button', { name: 'Enviar invitación' }))
}

describe('Invitar', () => {
  beforeEach(() => { post.mockReset(); get.mockReset(); get.mockImplementation(() => reply(200, [])) })

  it('sends this origin as the link and shows it when the email fails', async () => {
    post.mockReturnValue(reply(200, { email: 'a@b.co', emailSent: false, inviteUrl: 'http://x/invite/t' }))
    view()
    await submit()
    expect(post).toHaveBeenCalledWith('/api/v1/invitations', { body: { email: 'a@b.co', inviteUrlTemplate: `${window.location.origin}/invite/{token}` } })
    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue('http://x/invite/t')
  })

  it('shows the translated refusal for a non-admin', async () => {
    get.mockImplementation(() => reply(403, { detail: 'You are not allowed to send invitations.' }))
    view()
    expect(await screen.findByText('No tienes permiso para enviar invitaciones.')).toBeInTheDocument()
  })

  it('lists who was invited and offers to resend only what is not accepted', async () => {
    get.mockImplementation(() => reply(200, [
      { email: 'p@x.co', status: 'Pending', expiresAtUtc: '2030-01-08T12:00:00Z', acceptedAtUtc: null },
      { email: 'ok@x.co', status: 'Accepted', expiresAtUtc: '2030-01-08T12:00:00Z', acceptedAtUtc: '2030-01-02T12:00:00Z' },
    ]))
    view()
    expect(await screen.findByText('Pendiente')).toBeInTheDocument()
    expect(screen.getByText('Aceptada')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reenviar invitación a p@x.co' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reenviar invitación a ok@x.co' })).not.toBeInTheDocument()
  })
})
