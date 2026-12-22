import type { components } from './schema'

type S = components['schemas']

export type Transaction = S['TransactionDto']
export type TransactionSummary = S['TransactionSummaryDto']
export type TransactionFilter = S['TransactionFilterDto']
export type Account = S['AccountDto']
export type Category = S['CategoryDto']
export type Merchant = S['MerchantDto']
export type CategoryIconName = S['CategoryIcon']
export type AccountIconName = S['AccountIcon']
export type TimePeriod = S['TimePeriodFilter']
export type CategoryType = S['CategoryTypeEnum']
