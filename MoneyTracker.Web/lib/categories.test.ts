import { describe, expect, it } from 'vitest'
import type { CategoryNode } from './api/categories'
import { byKind, parentChoices, sortedChildren, validateCategory } from './categories'

const cat = (id: number, name: string, over: Partial<CategoryNode> = {}): CategoryNode => ({ id, name, type: 'Expense', ...over })

describe('categories', () => {
  const tree = [cat(1, 'Transporte'), cat(2, 'Comida', { children: [cat(5, 'Super', { parentId: 2 }), cat(4, 'Cafe', { parentId: 2 })] }), cat(3, 'Salario', { type: 'Income' }), cat(6, 'Transferencia', { type: 'Transfer' }), cat(7, 'Sin categoría', { isSystem: true })]
  it('lists one kind, alphabetical, without transfers', () => {
    expect(byKind(tree, 'expense').map(c => c.name)).toEqual(['Comida', 'Sin categoría', 'Transporte'])
    expect(byKind(tree, 'income').map(c => c.name)).toEqual(['Salario'])
  })
  it('lists only roots: the API also returns each child as a row of its own', () => {
    const flat = [...tree, cat(5, 'Super', { parentId: 2 }), cat(4, 'Cafe', { parentId: 2 })]
    expect(byKind(flat, 'expense').map(c => c.name)).toEqual(['Comida', 'Sin categoría', 'Transporte'])
  })
  it('sorts children', () => expect(sortedChildren(tree[1]!).map(c => c.name)).toEqual(['Cafe', 'Super']))
  it('offers only top-level non-system parents other than itself', () => {
    expect(parentChoices(byKind(tree, 'expense')).map(c => c.name)).toEqual(['Comida', 'Transporte'])
    expect(parentChoices(byKind(tree, 'expense'), tree[0]).map(c => c.name)).toEqual(['Comida'])
    expect(parentChoices([cat(9, 'Hija', { parentId: 2 })])).toEqual([])
  })
  it('validates the name', () => {
    expect(validateCategory('  ')).toBe('Escribe un nombre')
    expect(validateCategory('x'.repeat(101))).toBe('Máximo 100 caracteres')
    expect(validateCategory('Ocio')).toBeUndefined()
  })
})
