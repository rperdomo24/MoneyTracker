import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown } from '@/components/ui/markdown'
import { cleanMoney } from './money'
import { recommendationText, systemName } from './system-names'

describe('systemName', () => {
  it('translates system names and leaves the rest', () => {
    expect(systemName('Uncategorized - Expense')).toBe('Sin categoría')
    expect(systemName('Initial Balance - Income')).toBe('Saldo inicial')
    expect(systemName('Uncategorized stuff')).toBe('Uncategorized stuff')
  })
})

describe('API sentences', () => {
  it('translates transfer names and report recommendations', () => {
    expect(systemName('Credit Payment to Visa')).toBe('Pago de tarjeta a Visa')
    expect(systemName('Account Transfer from Banco to Ahorro')).toBe('Transferencia de Banco a Ahorro')
    expect(systemName('Transfer pizza')).toBe('Transfer pizza')
    expect(recommendationText('Your highest spending category was Food with $12.00. Consider setting a budget for it.')).toBe('Donde más gastaste fue Food: $12.00. Conviene ponerle un presupuesto.')
    expect(recommendationText('Something else')).toBe('Something else')
  })
})

describe('cleanMoney', () => {
  it.each([['abc12x', '12'], ['1,5', '1.5'], ['1.234', '1.23'], ['1,234.50', '1234.50'], ['1.234,50', '1234.50'], ['12.', '12.'], ['1..2', '1.2']])('%s -> %s', (raw, clean) => {
    expect(cleanMoney(raw)).toBe(clean)
  })
})

describe('Markdown', () => {
  it('renders bold and lists without raw markers or HTML', () => {
    const { container } = render(<Markdown text={'**Resumen** <img src=x>\n- uno\n- dos'} />)
    expect(screen.getByText('Resumen').tagName).toBe('STRONG')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(container.querySelector('img')).toBeNull()
  })
})
