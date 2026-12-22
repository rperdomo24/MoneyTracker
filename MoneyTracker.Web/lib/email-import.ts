import type { EmailSuggestion } from './api/email-import'
import type { FormState, TxType } from './tx-form'

// Fills a new movement from what the AI read in a bank email. The date is the local one the API already computed.
export function prefillFromSuggestion(s: EmailSuggestion): { type: TxType; prefill: Partial<FormState> & { amount: string } } {
  const type: TxType = s.type === 'Income' ? 'income' : s.type === 'Transfer' || s.type === 'TransferCandidate' ? 'transfer' : 'expense'
  return {
    type,
    prefill: {
      type, amount: String(Math.abs(s.amount)), merchant: s.merchant, notes: s.description, date: s.dateLocal.slice(0, 10),
      ...(s.suggestedAccountId ? { accountId: String(s.suggestedAccountId) } : {}),
      ...(type !== 'transfer' && s.suggestedCategoryId ? { categoryId: String(s.suggestedCategoryId) } : {}),
    },
  }
}
