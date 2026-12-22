import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Account, Category } from '@/lib/api/types'
import { AccAction, AccFilter, CatAction, CatFilter, PeriodFilter } from './combo-filters'

const cats: Category[] = [
  { id: 1, name: 'Comida', type: 'Expense' }, { id: 2, name: 'Café', type: 'Expense', parentId: 1 },
  { id: 3, name: 'Transporte', type: 'Expense' }, { id: 4, name: 'Salario', type: 'Income' },
]
const accounts: Account[] = [
  { id: 1, name: 'Banco Azul', bankName: 'Azul', type: 'Checking', currentBalance: 100 },
  { id: 2, name: 'Visa Oro', type: 'Credit', currentBalance: -40 },
  { id: 3, name: 'Oculta', type: 'Cash', isHidden: true, currentBalance: 0 },
]

function Controlled({ onChange }: { onChange: (v: number[]) => void }) {
  const [v, setV] = useState<number[]>([])
  return <CatFilter value={v} onChange={x => { setV(x); onChange(x) }} categories={cats} counts={new Map([[1, 3], [2, 1]])} />
}

describe('CatFilter', () => {
  it('searches without caring about accents, ticks several and applies them together', async () => {
    const onChange = vi.fn()
    render(<Controlled onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar por categoría' }))
    expect(screen.getByText('Gastos')).toBeInTheDocument()
    expect(within(screen.getByRole('option', { name: /Comida/ })).getByText('3')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('combobox'), 'cafe')
    await userEvent.click(screen.getByRole('option', { name: /Café/ }))
    await userEvent.clear(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: /Transporte/ }))
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar (2)' }))
    expect(onChange).toHaveBeenCalledWith([2, 3])
    expect(screen.getByRole('button', { name: 'Filtrar por categoría' })).toHaveTextContent('2 categorías')
  })

  it('clears with the × on the chip', async () => {
    const onChange = vi.fn()
    render(<CatFilter value={[4]} onChange={onChange} categories={cats} />)
    expect(screen.getByRole('button', { name: 'Filtrar por categoría' })).toHaveTextContent('Salario')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro' }))
    expect(onChange).toHaveBeenCalledWith([])
  })

  it('picks with the keyboard: arrows move, Enter ticks', async () => {
    const onChange = vi.fn()
    render(<CatFilter value={[]} onChange={onChange} categories={cats} />)
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar por categoría' }))
    await userEvent.type(screen.getByRole('combobox'), '{ArrowDown}{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar (1)' }))
    expect(onChange).toHaveBeenCalledWith([2])
  })
})

describe('AccFilter', () => {
  it('lists hidden accounts too, grouped, with their balance', async () => {
    render(<AccFilter value={[]} onChange={() => {}} accounts={accounts} />)
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar por cuenta' }))
    expect(screen.getByText('Tarjetas de crédito')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Oculta/ })).toBeInTheDocument()
    expect(within(screen.getByRole('option', { name: /Visa Oro/ })).getByText('−$40.00')).toBeInTheDocument()
  })
})

describe('bulk actions', () => {
  it('CatAction applies the picked category at once', async () => {
    const onPick = vi.fn()
    render(<CatAction categories={cats} onPick={onPick} />)
    await userEvent.click(screen.getByRole('button', { name: /Recategorizar/ }))
    await userEvent.click(screen.getByRole('option', { name: /Transporte/ }))
    expect(onPick).toHaveBeenCalledWith(3)
  })

  it('AccAction leaves hidden accounts out', async () => {
    const onPick = vi.fn()
    render(<AccAction accounts={accounts} onPick={onPick} />)
    await userEvent.click(screen.getByRole('button', { name: /Mover a cuenta/ }))
    expect(screen.queryByRole('option', { name: /Oculta/ })).toBeNull()
    await userEvent.click(screen.getByRole('option', { name: /Visa Oro/ }))
    expect(onPick).toHaveBeenCalledWith(2)
  })
})

describe('PeriodFilter', () => {
  it('shows the current period, changes it with one click and resets with the ×', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<PeriodFilter value="ThisMonth" onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Periodo' })).toHaveTextContent('Este mes')
    expect(screen.queryByRole('button', { name: 'Quitar filtro' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Periodo' }))
    expect(screen.queryByRole('combobox')).toBeNull() // no search box for seven fixed options
    await userEvent.click(screen.getByRole('option', { name: /30 días/ }))
    expect(onChange).toHaveBeenCalledWith('Last30Days')
    rerender(<PeriodFilter value="Last30Days" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro' }))
    expect(onChange).toHaveBeenLastCalledWith('ThisMonth')
  })
})
