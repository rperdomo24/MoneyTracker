import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { DateIn } from './date-in'

function Harness() {
  const [v, setV] = useState('2026-12-05')
  return <><DateIn label="Fecha" value={v} onChange={setV} /><output>{v || 'vacía'}</output></>
}

describe('DateIn', () => {
  it('reads and writes dd/mm/aaaa, empties and warns on an impossible date, and picks from its calendar', async () => {
    render(<Harness />)
    const field = screen.getByLabelText('Fecha')
    expect(field).toHaveValue('05/12/2026')
    await userEvent.clear(field)
    await userEvent.type(field, '31/02/2026')
    await userEvent.tab()
    expect(screen.getByRole('status')).toHaveTextContent('vacía')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Abrir calendario: Fecha' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    await userEvent.click(screen.getAllByRole('button', { name: /^09\// })[0]!)
    expect(field).toHaveValue(screen.getByRole('status').textContent!.split('-').reverse().join('/'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
