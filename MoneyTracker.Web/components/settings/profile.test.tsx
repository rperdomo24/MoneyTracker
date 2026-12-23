import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Perfil } from './profile'

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) }) }))

const get = vi.fn()
const put = vi.fn()
vi.mock('@/lib/api/client', () => ({ api: { GET: (...a: unknown[]) => get(...a), PUT: (...a: unknown[]) => put(...a) } }))

const json = (data: unknown) => Promise.resolve({ response: Response.json(data) })
const ok = () => Promise.resolve({ response: new Response(null, { status: 200 }) })
const fail = (detail: string) => Promise.resolve({ response: Response.json({ detail }, { status: 400 }) })
const wrap = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Perfil /></QueryClientProvider>)

beforeEach(() => {
  for (const m of [get, put, toastSuccess, toastError]) m.mockReset()
  get.mockImplementation(() => json({ displayName: 'Rafa', email: 'rafa@example.com', twoFactorEnabled: false }))
})

describe('Perfil', () => {
  it('shows the account and saves a new name', async () => {
    put.mockReturnValue(ok())
    wrap()
    expect(await screen.findByLabelText('Correo')).toHaveValue('rafa@example.com')
    const save = screen.getByRole('button', { name: 'Guardar nombre' })
    expect(save).toBeDisabled()
    const name = screen.getByLabelText('Nombre')
    await userEvent.clear(name)
    await userEvent.type(name, 'Rafael')
    await userEvent.click(save)
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/profile/display-name', { body: { displayName: 'Rafael' } }))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Nombre actualizado'))
  })

  it('saves the budget warning percentage', async () => {
    get.mockImplementation(() => json({ displayName: 'Rafa', email: 'rafa@example.com', nearLimitPercent: 80 }))
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('radio', { name: '90%' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/profile/near-limit', { body: { percent: 90 } }))
  })

  it('turns two-factor on', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.click(await screen.findByRole('switch', { name: 'Verificación en dos pasos' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/profile/two-factor', { body: { enabled: true } }))
  })

  it('validates the new password before calling the API', async () => {
    wrap()
    await userEvent.type(await screen.findByLabelText('Contraseña actual'), 'Vieja12345')
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'corta')
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    expect(await screen.findByText('Usa al menos 10 caracteres')).toBeInTheDocument()
    expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument()
    expect(put).not.toHaveBeenCalled()
  })

  it('changes the password and clears the form', async () => {
    put.mockReturnValue(ok())
    wrap()
    await userEvent.type(await screen.findByLabelText('Contraseña actual'), 'Vieja12345')
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'Nueva12345x')
    await userEvent.type(screen.getByLabelText('Repite la contraseña nueva'), 'Nueva12345x')
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/v1/profile/password', { body: { currentPassword: 'Vieja12345', newPassword: 'Nueva12345x' } }))
    await waitFor(() => expect(screen.getByLabelText('Contraseña actual')).toHaveValue(''))
  })

  it('shows the API message when the current password is wrong', async () => {
    put.mockReturnValue(fail('Incorrect password.'))
    wrap()
    await userEvent.type(await screen.findByLabelText('Contraseña actual'), 'Equivocada1')
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'Nueva12345x')
    await userEvent.type(screen.getByLabelText('Repite la contraseña nueva'), 'Nueva12345x')
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    expect(await screen.findByText('La contraseña actual es incorrecta.')).toBeInTheDocument()
    expect(toastSuccess).not.toHaveBeenCalled()
  })
})
