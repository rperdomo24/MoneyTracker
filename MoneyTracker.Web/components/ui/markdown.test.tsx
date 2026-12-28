import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from './markdown'

describe('Markdown', () => {
  it('draws a pipe table between the text around it', () => {
    render(<Markdown text={'## Por mes\n| Mes | Gasto |\n| --- | --- |\n| octubre | $10.00 |\n\nListo'} />)
    expect(screen.getAllByRole('columnheader').map(c => c.textContent)).toEqual(['Mes', 'Gasto'])
    expect(screen.getAllByRole('cell').map(c => c.textContent)).toEqual(['octubre', '$10.00'])
    expect(screen.getByText('Listo')).toBeInTheDocument()
  })
})
