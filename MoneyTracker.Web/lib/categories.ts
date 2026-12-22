import type { CategoryNode } from './api/categories'

export type CategoryKind = 'expense' | 'income'
// The API returns every category as a row AND nests the children under their parent: roots only, or children show twice.
// Transfers are system plumbing, not something the user manages.
export const byKind = (tree: CategoryNode[], kind: CategoryKind): CategoryNode[] =>
  tree.filter(c => !c.parentId && c.type === (kind === 'income' ? 'Income' : 'Expense')).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))

export const sortedChildren = (c: CategoryNode): CategoryNode[] => [...(c.children ?? [])].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))

// Only parents without subcategories of their own can become a child: the app keeps two levels.
export const parentChoices = (tops: CategoryNode[], item?: CategoryNode): CategoryNode[] =>
  tops.filter(c => !c.isSystem && c.id !== item?.id && !c.parentId)

export function validateCategory(name: string): string | undefined {
  if (!name.trim()) return 'Escribe un nombre'
  if (name.trim().length > 100) return 'Máximo 100 caracteres'
  return undefined
}
