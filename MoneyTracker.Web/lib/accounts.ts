import type { Account } from './api/types'
import { addMonths, cardCycle, mStart, today, type DateKey } from './dates'
import { parseMoney } from './money'
import { parsePct } from './pct'

type AccountType = NonNullable<Account['type']>
// "None" is the API's empty value and is not offered.
export const ACCOUNT_TYPES: readonly (readonly [AccountType, string])[] = [['Checking', 'Cuenta corriente'], ['Savings', 'Ahorros'], ['Bank', 'Banco'], ['Cash', 'Efectivo'], ['Investment', 'Inversión'], ['Credit', 'Tarjeta de crédito']]
export const typeName = (t?: AccountType): string => ACCOUNT_TYPES.find(x => x[0] === t)?.[1] ?? 'Cuenta'

export type AccountForm = { name: string; type: AccountType; bank: string; cardName: string; balance: string; limit: string; cut: string; pay: string; rate: string; notes: string }
export type AccountErrors = Partial<Record<'name' | 'balance' | 'limit' | 'cut' | 'pay' | 'rate', string>>

const dayOk = (s: string) => !s.trim() || (Number.isInteger(Number(s)) && Number(s) >= 1 && Number(s) <= 31)

export function validateAccount(f: AccountForm, creating: boolean): AccountErrors {
  const e: AccountErrors = {}
  const credit = f.type === 'Credit'
  if (!f.name.trim()) e.name = 'Escribe un nombre'
  else if (f.name.trim().length > 100) e.name = 'Máximo 100 caracteres'
  if (creating && f.balance.trim() && parseMoney(f.balance) === null) e.balance = 'Usa solo números, por ejemplo 100.00'
  if (credit) {
    const limit = parseMoney(f.limit)
    if (!limit || Number(limit) <= 0) e.limit = f.limit.trim() ? 'El límite debe ser mayor que cero' : 'Escribe el límite de la tarjeta'
    if (!dayOk(f.cut)) e.cut = 'Un día del 1 al 31'
    if (!dayOk(f.pay)) e.pay = 'Un día del 1 al 31'
    if (f.rate.trim() && parsePct(f.rate, 200) === null) e.rate = 'Un porcentaje entre 0 y 200'
  }
  return e
}

// Credit cards keep debt as a negative balance, so what the user types as "deuda" is negated.
export const initialBalance = (f: AccountForm): number => {
  const v = Number(parseMoney(f.balance) ?? 0)
  return f.type === 'Credit' ? -v : v
}

export const toBody = (f: AccountForm, base: Account | undefined, extra: { color: string; icon: NonNullable<Account['icon']>; includeInNetWorth: boolean; isHidden: boolean }): Account => {
  const credit = f.type === 'Credit'
  return {
    ...base, name: f.name.trim(), type: f.type, bankName: f.bank.trim() || null, cardDisplayName: credit ? f.cardName.trim() || null : null,
    creditLimit: credit ? Number(parseMoney(f.limit)) : 0, cutDay: credit && f.cut.trim() ? Number(f.cut) : null, paymentDay: credit && f.pay.trim() ? Number(f.pay) : null,
    annualInterestRate: credit && f.rate.trim() ? parsePct(f.rate, 200) : null, notes: f.notes.trim() || null, ...extra,
  }
}

export const groupAccounts = (list: Account[]) => ({
  cards: list.filter(a => !a.isHidden && a.type === 'Credit'),
  accounts: list.filter(a => !a.isHidden && a.type !== 'Credit'),
  hidden: list.filter(a => a.isHidden),
})

// Card and account colors from the design (blue, graphite, cyan, teal) plus a few more. The API stores one color string.
export const ACCOUNT_COLORS = ['#1d3fd1', '#141b2e', '#0891b2', '#0d9488', '#7c3aed', '#be185d', '#d97706', '#64748b'] as const
export const defaultColor = (t?: AccountType): string => (t === 'Investment' ? '#0891b2' : t === 'Cash' ? '#0d9488' : '#1d3fd1')

// Cards are drawn as a gradient from the account color to a lighter shade of it.
export const cardSkin = (color?: string | null): string => {
  const c = color || 'rgb(var(--brand))'
  return `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 70%, white))`
}

// Next payment day: after the next cut when both days are known, otherwise the next time the payment day comes around.
export function nextPayment(a: Pick<Account, 'cutDay' | 'paymentDay'>, now: DateKey = today()): DateKey | null {
  if (!a.paymentDay) return null
  if (a.cutDay) return cardCycle(a.cutDay, a.paymentDay, now).pay
  const thisMonth = addMonths(mStart(now), 0, a.paymentDay)
  return thisMonth >= now ? thisMonth : addMonths(mStart(now), 1, a.paymentDay)
}

export const creditUse = (a: Pick<Account, 'currentBalance' | 'creditLimit'>): number =>
  a.creditLimit ? Math.max(0, -(a.currentBalance ?? 0)) / a.creditLimit : 0

type Panel = 'all' | 'have' | 'owe'
export const PANEL_TABS: readonly (readonly [Panel, string])[] = [['all', 'Todo'], ['have', 'Activos'], ['owe', 'Deudas']]
// Side panel groups: banks and cash, investments, cards. Hidden accounts never show.
export function panelGroups(list: Account[], tab: Panel) {
  const show = (a: Account) => !a.isHidden && (tab === 'all' || (tab === 'have' ? (a.currentBalance ?? 0) >= 0 : (a.currentBalance ?? 0) < 0))
  const named = [...list].sort((a, b) => a.name.localeCompare(b.name, 'es')).filter(show)
  const groups = [
    ['Bancos y efectivo', named.filter(a => a.type !== 'Credit' && a.type !== 'Investment')],
    ['Inversiones', named.filter(a => a.type === 'Investment')],
    ['Tarjetas', named.filter(a => a.type === 'Credit')],
  ] as const
  // Subtotal counts only accounts included in the global balance, like the headline.
  return groups.filter(([, l]) => l.length).map(([title, l]) => ({ title, list: l, subtotal: l.filter(a => a.includeInNetWorth).reduce((s, a) => s + (a.currentBalance ?? 0), 0) }))
}
