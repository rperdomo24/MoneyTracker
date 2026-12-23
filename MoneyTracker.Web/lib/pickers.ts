import type { Usage } from './api/usage'
import type { Account, Category } from './api/types'

// Accent- and case-insensitive text for searching.
export const norm = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const uses = (usage: Usage, id?: number): number => usage[String(id)] ?? 0
// Most used first; ties alphabetical so the order is stable.
const byUse = (usage: Usage) => (a: { id?: number; name?: string }, b: { id?: number; name?: string }) =>
  uses(usage, b.id) - uses(usage, a.id) || (a.name ?? '').localeCompare(b.name ?? '', 'es')

// --- accounts ---
export const ACCOUNT_GROUPS: readonly (readonly [string, (a: Account) => boolean])[] = [
  ['Bancos', a => a.type !== 'Credit' && a.type !== 'Cash' && a.type !== 'Wallet' && a.type !== 'Investment'],
  ['Tarjetas de crédito', a => a.type === 'Credit'],
  ['Efectivo', a => a.type === 'Cash' || a.type === 'Wallet'],
  ['Inversiones', a => a.type === 'Investment'],
]

// Hidden accounts only show up while searching (or when already chosen).
export const accountPool = (accounts: Account[], opts: { exclude?: string; q?: string; selected?: string }): Account[] =>
  accounts.filter(a => String(a.id) !== opts.exclude && (!a.isHidden || !!opts.q || String(a.id) === opts.selected))

export const searchAccounts = (pool: Account[], q: string): Account[] =>
  pool.filter(a => norm(`${a.name} ${a.bankName ?? ''} ${a.cardDisplayName ?? ''}`).includes(norm(q)))

export const topAccounts = (pool: Account[], usage: Usage, n: number): Account[] => [...pool].sort(byUse(usage)).slice(0, n)

export const quickAccounts = (accounts: Account[], usage: Usage, selected: string, n = 3): Account[] =>
  accounts.filter(a => !a.isHidden && String(a.id) !== selected).sort(byUse(usage)).slice(0, n)

// --- categories ---
// What a movement of this kind can use: no hidden, system or transfer categories.
export const pickableCategories = (categories: Category[], income: boolean): Category[] =>
  categories.filter(c => !c.isHidden && !c.isSystem && (c.type === 'Income') === income && c.type !== 'Transfer')

// 8 tiles: the most used, always including the selected one.
export function topCategories(all: Category[], usage: Usage, selected: string, n = 8): Category[] {
  let top = [...all].sort(byUse(usage)).slice(0, n)
  const chosen = all.find(c => String(c.id) === selected)
  if (chosen && !top.includes(chosen)) top = [chosen, ...top.slice(0, n - 1)]
  return top
}

export type CategoryBranch = { parent: Category; children: Category[] }
// Parent -> children, alphabetical. A child whose parent is not pickable is shown as a top-level entry.
export function categoryBranches(all: Category[]): CategoryBranch[] {
  const ids = new Set(all.map(c => c.id))
  const byName = (a: Category, b: Category) => (a.name ?? '').localeCompare(b.name ?? '', 'es')
  return all.filter(c => !c.parentId || !ids.has(c.parentId)).sort(byName)
    .map(parent => ({ parent, children: all.filter(c => c.parentId === parent.id).sort(byName) }))
}

export const searchCategories = (all: Category[], q: string): Category[] => {
  const parent = (c: Category) => all.find(p => p.id === c.parentId)?.name ?? ''
  return all.filter(c => norm(c.name ?? '').includes(norm(q)) || norm(parent(c)).includes(norm(q))).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'es'))
}
export const parentName = (all: Category[], c: Category): string | undefined => all.find(p => p.id === c.parentId)?.name
