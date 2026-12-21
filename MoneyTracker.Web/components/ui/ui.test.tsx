import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Amount, Btn, Seg, Sheet } from '.'

const text = (el: HTMLElement) => el.textContent?.replace(/ /g, ' ')

describe('Btn', () => {
  it('applies the variant and defaults to type=button', () => {
    render(<Btn v="primary">Ok</Btn>)
    const b = screen.getByRole('button', { name: 'Ok' })
    expect(b).toHaveClass('bg-brand')
    expect(b).toHaveAttribute('type', 'button')
  })

  it('does not fire when disabled', async () => {
    const fn = vi.fn()
    render(<Btn disabled onClick={fn}>Ok</Btn>)
    await userEvent.click(screen.getByRole('button'))
    expect(fn).not.toHaveBeenCalled()
  })
})

describe('Seg', () => {
  it('changes value on click', async () => {
    function Harness() {
      const [v, setV] = useState<'a' | 'b'>('a')
      return <Seg value={v} onChange={setV} options={[['a', 'A'], ['b', 'B']]} />
    }
    render(<Harness />)
    expect(screen.getByRole('radio', { name: 'A' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'B' }))
    expect(screen.getByRole('radio', { name: 'B' })).toBeChecked()
  })
})

describe('Amount', () => {
  it.each([
    ['income', '+$5.00'],
    ['expense', '−$5.00'],
    ['transfer', '$5.00'],
    ['adjustment', '±$5.00'],
  ] as const)('%s -> %s', (type, expected) => {
    const { container } = render(<Amount value={5} type={type} />)
    expect(text(container)).toBe(expected)
  })
})

describe('Sheet', () => {
  it('closes with Escape', () => {
    const onOpenChange = vi.fn()
    render(<Sheet open onOpenChange={onOpenChange} title="Hola"><p>x</p></Sheet>)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('stays open when onEscapeKeyDown prevents default', () => {
    const onOpenChange = vi.fn()
    render(<Sheet open onOpenChange={onOpenChange} title="Hola" onEscapeKeyDown={e => e.preventDefault()}><p>x</p></Sheet>)
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
