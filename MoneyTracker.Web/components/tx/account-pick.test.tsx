import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AccountPick } from './account-pick'

vi.mock('@/components/accounts/account-form', () => ({ AccountFormSheet: () => <p>formulario de cuenta</p> }))

describe('AccountPick with no accounts', () => {
  it('offers to create one and selects it once it exists', async () => {
    const onChange = vi.fn()
    const props = { label: 'Cuenta', value: '', usage: {}, onChange }
    const { rerender } = render(<AccountPick {...props} accounts={[]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cuenta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(screen.getByText('formulario de cuenta')).toBeInTheDocument()
    rerender(<AccountPick {...props} accounts={[{ id: 9, name: 'Nueva' }]} />)
    expect(onChange).toHaveBeenCalledWith('9')
  })
})
