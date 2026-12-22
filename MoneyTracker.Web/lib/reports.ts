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
