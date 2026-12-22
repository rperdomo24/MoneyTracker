// Share of the month's total for one row, for the bar. Totals themselves come from the API.
export const share = (part: number, total: number): number => (total !== 0 ? Math.min(1, Math.abs(part) / Math.abs(total)) : 0)
export const percent = (part: number, total: number): string => `${Math.round(share(part, total) * 100)}%`
