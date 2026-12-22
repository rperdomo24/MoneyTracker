import type { Benefit, BenefitType } from './api/benefits'
import { money, parseMoney } from './money'
import { parsePct } from './pct'

export const TYPES: readonly (readonly [BenefitType, string])[] = [['Cashback', 'Reembolso'], ['Points', 'Puntos'], ['Miles', 'Millas'], ['Discount', 'Descuento']]
export const typeLabel = (t: BenefitType): string => TYPES.find(x => x[0] === t)?.[1] ?? t

// The API stores the rate as a fraction; people type and read percent. Rounded to avoid 0.07 * 100 = 7.000000000000001.
export const rateLabel = (rate: number): string => `${Math.round(rate * 10000) / 100} %`
export const rateFraction = (pct: number): number => Math.round(pct * 100) / 10000

export const summary = (b: Benefit): string =>
  [`${rateLabel(b.benefitRate)} ${typeLabel(b.benefitType).toLowerCase()}`, b.categoryName ? `en ${b.categoryName}` : 'en todo', b.merchantPattern ? `en “${b.merchantPattern}”` : '', b.maxMonthlyCap ? `hasta ${money(b.maxMonthlyCap)} al mes` : ''].filter(Boolean).join(' · ')

export type BenefitForm = { accountId: string; name: string; type: BenefitType; rate: string; categoryId: string; pattern: string; cap: string }
export type BenefitErrors = Partial<Record<'account' | 'name' | 'rate' | 'cap', string>>

export function validateBenefit(f: BenefitForm): BenefitErrors {
  const e: BenefitErrors = {}
  if (!f.accountId) e.account = 'Elige una tarjeta'
  if (!f.name.trim()) e.name = 'Escribe un nombre'
  const pct = parsePct(f.rate)
  if (pct === null || pct <= 0) e.rate = 'Escribe un porcentaje entre 0 y 100, por ejemplo 5'
  if (f.cap.trim()) {
    const cap = parseMoney(f.cap)
    if (!cap || Number(cap) <= 0) e.cap = 'Usa un monto mayor que cero, por ejemplo 50.00'
  }
  return e
}
