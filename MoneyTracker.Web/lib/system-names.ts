// The API names its system categories (and the movements built from them) in English.
const NAMES: readonly (readonly [RegExp, string])[] = [
  [/^Uncategorized( - (Income|Expense))?$/i, 'Sin categoría'],
  [/^Initial Balance( - (Income|Expense))?$/i, 'Saldo inicial'],
  [/^Balance Adjustment( - (Income|Expense))?$/i, 'Ajuste de saldo'],
]
export const systemName = (name: string): string => NAMES.find(([re]) => re.test(name))?.[1] ?? name
