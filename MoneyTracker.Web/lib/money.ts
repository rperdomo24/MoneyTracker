// The API sends amounts as JSON numbers (decimal). Format only with Intl and never sum floats for totals the API
// already provides. Amounts typed by the user stay as exact decimal strings ("9.99") until they are sent.
const currency = new Intl.NumberFormat('es-SV', { style: 'currency', currency: 'USD' })
const currencyWhole = new Intl.NumberFormat('es-SV', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

export function money(amount: number, { sign, whole }: { sign?: boolean; whole?: boolean } = {}): string {
  const text = (whole ? currencyWhole : currency).format(Math.abs(amount))
  // What rounds to zero carries no sign: never "−$0.00".
  return (!/[1-9]/.test(text) ? '' : amount < 0 ? '−' : sign && amount > 0 ? '+' : '') + text
}

// "9.9" -> "9.90", "1,234.50" -> "1234.50", "1.234" -> "1234.00". The last separator followed by 1-2 digits is the
// decimal point. Returns null for empty/invalid/negative input. No floating point is involved.
export function parseMoney(input: string): string | null {
  const s = String(input ?? '').trim().replace(/[\s$]/g, '')
  if (!s) return null
  const m = /^(\d(?:[\d.,]*?\d)??)(?:[.,](\d{1,2}))?$/.exec(s)
  if (!m) return null
  const whole = (m[1] ?? '').replace(/[.,]/g, '')
  if (!/^\d+$/.test(whole)) return null
  return `${whole.replace(/^0+(?=\d)/, '')}.${(m[2] ?? '').padEnd(2, '0')}`
}

// What a money field accepts while typing: digits and one decimal point (a comma becomes a point), two decimals.
export function cleanMoney(raw: string): string {
  let s = raw.replace(/[^\d.,]/g, '')
  // Grouped amounts can only arrive pasted.
  if (/^\d{1,3}(,\d{3})+\.\d*$/.test(s)) s = s.replace(/,/g, '')
  else if (/^\d{1,3}(\.\d{3})+,\d*$/.test(s)) s = s.replace(/\./g, '')
  const [whole, ...rest] = s.replace(/,/g, '.').split('.')
  return rest.length ? `${whole}.${rest.join('').slice(0, 2)}` : whole!
}
