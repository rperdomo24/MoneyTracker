// Share of the month's total for one row, for the bar. Totals themselves come from the API.
export const share = (part: number, total: number): number => (total !== 0 ? Math.min(1, Math.abs(part) / Math.abs(total)) : 0)
export const percent = (part: number, total: number): string => `${Math.round(share(part, total) * 100)}%`

// Savings as a share of income, rounded; null when there was no income to compare with.
export const savingsRate = (balance: number, income: number): number | null => (income > 0 ? Math.round((balance / income) * 100) : null)

const cell = (v: string | number): string => {
  const s = String(v)
  // Quote when needed and defuse spreadsheet formulas in user-entered names.
  const safe = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
export const toCsv = (rows: readonly (readonly (string | number)[])[]): string => rows.map(r => r.map(cell).join(',')).join('\r\n')

// Category where each account spent most, keyed by account name (card rows have no category of their own).
export function topCategoryByCard(txs: readonly { accountName: string; categoryName: string; amount: number; isExpense: boolean }[]): Map<string, string> {
  const sums = new Map<string, Map<string, number>>()
  for (const t of txs) {
    if (!t.isExpense) continue
    const byCat = sums.get(t.accountName) ?? new Map<string, number>()
    byCat.set(t.categoryName, (byCat.get(t.categoryName) ?? 0) + Math.abs(t.amount))
    sums.set(t.accountName, byCat)
  }
  const top = new Map<string, string>()
  for (const [acc, byCat] of sums) top.set(acc, [...byCat].sort((a, b) => b[1] - a[1])[0]![0])
  return top
}
