import type { LucideIcon } from 'lucide-react'
import { ACCOUNT_ICONS, CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from './api/icons'
import type { Account, Category, Transaction } from './api/types'
import { money } from './money'
import { ACCOUNT_GROUPS, categoryBranches, pickableCategories } from './pickers'

// One row of a combobox list (filters and bulk actions). `count` is the number of movements it would match.
export type ComboItem = { id: number; label: string; sub?: string; parent?: string; color?: string; icon?: LucideIcon; meta?: string; metaNeg?: boolean; count?: number; group: string; indent?: boolean }

const byName = (a: { name?: string }, b: { name?: string }) => (a.name ?? '').localeCompare(b.name ?? '', 'es')

// How many of `txs` each category has; a child also counts toward its parent, so picking the parent shows its real reach.
export function countByCategory(txs: Transaction[], categories: Category[]): Map<number, number> {
  const parentOf = new Map(categories.map(c => [c.id!, c.parentId ?? null] as const))
  const counts = new Map<number, number>()
  const add = (id: number) => counts.set(id, (counts.get(id) ?? 0) + 1)
  for (const t of txs) {
    if (!t.categoryId) continue
    add(t.categoryId)
    const p = parentOf.get(t.categoryId)
    if (p) add(p)
  }
  return counts
}

export function countByAccount(txs: Transaction[]): Map<number, number> {
  const counts = new Map<number, number>()
  for (const t of txs) if (t.accountId) counts.set(t.accountId, (counts.get(t.accountId) ?? 0) + 1)
  return counts
}

// Gastos then Ingresos, each parent followed by its children. Hidden, system and transfer categories are left out.
export function categoryOptions(categories: Category[], counts?: Map<number, number>): ComboItem[] {
  return ([[false, 'Gastos'], [true, 'Ingresos']] as const).flatMap(([income, group]) =>
    categoryBranches(pickableCategories(categories, income)).flatMap(({ parent, children }) => {
      const item = (c: Category, extra: Partial<ComboItem> = {}): ComboItem => ({
        id: c.id!, label: c.name ?? '', color: c.color ?? undefined, icon: (c.icon && CATEGORY_ICONS[c.icon]) || FALLBACK_CATEGORY_ICON,
        count: counts ? counts.get(c.id!) ?? 0 : undefined, group, ...extra,
      })
      return [item(parent), ...children.map(c => item(c, { parent: parent.name ?? '', indent: true }))]
    }))
}

const ACCOUNT_COLORS_FALLBACK = '#1d3fd1'

// Grouped by type, alphabetical, with the balance. Hidden accounts are listed only for filters (`withHidden`).
export function accountOptions(accounts: Account[], opts: { counts?: Map<number, number>; withHidden?: boolean } = {}): ComboItem[] {
  return ACCOUNT_GROUPS.flatMap(([group, test]) =>
    accounts.filter(a => test(a) && (opts.withHidden || !a.isHidden)).sort(byName).map(a => ({
      id: a.id!, label: a.name ?? '', sub: a.bankName ?? undefined, color: a.color ?? ACCOUNT_COLORS_FALLBACK,
      icon: (a.icon && ACCOUNT_ICONS[a.icon]) || ACCOUNT_ICONS.Wallet,
      meta: money(a.currentBalance ?? 0), metaNeg: (a.currentBalance ?? 0) < 0, count: opts.counts ? opts.counts.get(a.id!) ?? 0 : undefined, group,
    })))
}

// "Café" / "2 categorías": what the closed chip says.
export const chipLabel = (picked: number[], empty: string, one: (id: number) => string, many: (n: number) => string): string =>
  !picked.length ? empty : picked.length === 1 ? one(picked[0]!) : many(picked.length)
