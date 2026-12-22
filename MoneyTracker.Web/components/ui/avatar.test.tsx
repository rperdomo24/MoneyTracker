import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { UserAvatar } from './avatar'

describe('UserAvatar', () => {
  it('shows the stored photo when there is one', () => {
    const { container } = render(<UserAvatar name="Ana" src="data:image/png;base64,AAAA" />)
    expect(container.querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,AAAA')
  })
  it('falls back to the first letter of the name, or ? without one', () => {
    const { container, rerender } = render(<UserAvatar name=" ana" src={null} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('A')
    rerender(<UserAvatar />)
    expect(container).toHaveTextContent('?')
  })
})
