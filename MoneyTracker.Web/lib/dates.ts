// Calendar dates are local "YYYY-MM-DD" keys. Never use new Date('YYYY-MM-DD') or toISOString() for them:
// both go through UTC and can shift the day.
export type DateKey = string

export const pad = (n: number) => (n < 10 ? '0' : '') + n

export const dateKey = (d: Date = new Date()): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Also takes an API timestamp ("2027-02-21T00:00:00Z"): only the calendar day counts, never the zone.
export const parseDateOnly = (k: DateKey): Date => {
  const [y = '0', m = '1', d = '1'] = String(k).slice(0, 10).split('-')
  return new Date(+y, +m - 1, +d)
}

// A function, not a constant: a module-level value would go stale and differ between server and client renders.
export const today = (): DateKey => dateKey()

export const addDays = (k: DateKey, n: number): DateKey => {
  const d = parseDateOnly(k)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}

// Adds months keeping the day (or `day`), clamped to the target month's last day (Jan 31 + 1 month = Feb 28/29).
export const addMonths = (k: DateKey, n: number, day?: number): DateKey => {
  const d = parseDateOnly(k)
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1)
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
  t.setDate(Math.min(day || d.getDate(), last))
  return dateKey(t)
}

export const daysBetween = (a: DateKey, b: DateKey): number => Math.round((parseDateOnly(b).getTime() - parseDateOnly(a).getTime()) / 864e5)

export const mStart = (k: DateKey): DateKey => k.slice(0, 8) + '01'

export const mEnd = (k: DateKey): DateKey => {
  const d = parseDateOnly(k)
  return dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))
}

export const dmy = (k: DateKey): string => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`

// "5/12/2026" -> "2026-12-05"; '' when it is not a real date.
export const parseDmy = (text: string): DateKey => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim())
  if (!m) return ''
  const d = new Date(+m[3]!, +m[2]! - 1, +m[1]!)
  return d.getDate() === +m[1]! && d.getMonth() === +m[2]! - 1 && +m[3]! > 1900 ? dateKey(d) : ''
}

export const fdate = (k: DateKey, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string =>
  new Intl.DateTimeFormat('es-SV', options).format(parseDateOnly(k)).replace('.', '')

export const rel = (k: DateKey, from: DateKey = today()): string => {
  const n = daysBetween(from, k)
  if (n === 0) return 'Hoy'
  if (n === 1) return 'Mañana'
  if (n === -1) return 'Ayer'
  return n > 0 ? `En ${n} días` : `Hace ${-n} días`
}

// Next statement cut on/after `k`, and the first payment day strictly after that cut.
export function cardCycle(cut: number, pay: number, k: DateKey = today()): { cut: DateKey; pay: DateKey } {
  const t = parseDateOnly(k)
  const clamp = (y: number, m: number, d: number) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()))
  let c = clamp(t.getFullYear(), t.getMonth(), cut)
  if (c < t) c = clamp(t.getFullYear(), t.getMonth() + 1, cut)
  let p = clamp(c.getFullYear(), c.getMonth(), pay)
  if (p <= c) p = clamp(c.getFullYear(), c.getMonth() + 1, pay)
  return { cut: dateKey(c), pay: dateKey(p) }
}

// Fortnight (1st-15th / 16th-end) containing `k`.
export function half(k: DateKey = today()): { h: 1 | 2; start: DateKey; end: DateKey } {
  const d = parseDateOnly(k)
  const y = d.getFullYear()
  const m = d.getMonth()
  const h = d.getDate() <= 15 ? 1 : 2
  return {
    h,
    start: dateKey(new Date(y, m, h === 1 ? 1 : 16)),
    end: dateKey(new Date(y, m, h === 1 ? 15 : new Date(y, m + 1, 0).getDate())),
  }
}
