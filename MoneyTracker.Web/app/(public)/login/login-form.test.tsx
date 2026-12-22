import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginForm } from './login-form'

const authCall = vi.fn()
vi.mock('@/lib/api/auth-client', () => ({ authCall: (...a: unknown[]) => authCall(...a) }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('next=/movimientos') }))
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }))

const assign = vi.fn()
const realLocation = window.location

beforeEach(() => {
  authCall.mockReset()
  assign.mockReset()
  Object.defineProperty(window, 'location', { configurable: true, value: { assign, href: 'http://localhost/', origin: 'http://localhost' } })
})
afterEach(() => Object.defineProperty(window, 'location', { configurable: true, value: realLocation }))

async function fillAndSubmit() {
  await userEvent.type(document.querySelector('input[name="email"]')!, 'ana@example.com')
  await userEvent.type(document.querySelector('input[name="password"]')!, 'Secreta12345')
  await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
}

describe('LoginForm', () => {
  it('asks for the code when the API requires it, then enters', async () => {
    authCall.mockResolvedValueOnce({ ok: true, data: { otpRequired: true, challengeToken: 'abc' } }).mockResolvedValueOnce({ ok: true, data: { ok: true } })
    render(<LoginForm />)
    await fillAndSubmit()
    await userEvent.type(await waitFor(() => { const i = document.querySelector('input[name="code"]'); if (!i) throw new Error('no code field'); return i }), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Verificar' }))
    expect(authCall).toHaveBeenNthCalledWith(1, 'login', { email: 'ana@example.com', password: 'Secreta12345' })
    expect(authCall).toHaveBeenNthCalledWith(2, 'login-otp', { challengeToken: 'abc', code: '123456' })
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/movimientos'))
  })

  it('goes straight in when two-step verification is off', async () => {
    authCall.mockResolvedValueOnce({ ok: true, data: { otpRequired: false } })
    render(<LoginForm />)
    await fillAndSubmit()
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/movimientos'))
    expect(document.querySelector('input[name="code"]')).toBeNull()
    expect(authCall).toHaveBeenCalledTimes(1)
  })

  it('stays on the form and shows the error when the password is wrong', async () => {
    authCall.mockResolvedValueOnce({ ok: false, status: 401, message: 'Correo o contraseña incorrectos.' })
    render(<LoginForm />)
    await fillAndSubmit()
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
    expect(assign).not.toHaveBeenCalled()
    expect(document.querySelector('input[name="code"]')).toBeNull()
  })
})
