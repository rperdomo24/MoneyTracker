import type { EmailSuggestion } from './api/email-import'
import type { FormState, TxType } from './tx-form'

// Fills a new movement from what the AI read in a bank email. The date is the local one the API already computed.
export const suggestionType = (s: EmailSuggestion): TxType => (s.type === 'Income' ? 'income' : s.type === 'Transfer' || s.type === 'TransferCandidate' ? 'transfer' : 'expense')

export function prefillFromSuggestion(s: EmailSuggestion): { type: TxType; prefill: Partial<FormState> & { amount: string } } {
  const type = suggestionType(s)
  return {
    type,
    prefill: {
      type, amount: String(Math.abs(s.amount)), merchant: s.merchant, notes: s.description, date: s.dateLocal.slice(0, 10),
      ...(s.suggestedAccountId ? { accountId: String(s.suggestedAccountId) } : {}),
      ...(type === 'transfer' && s.suggestedDestinationAccountId ? { toAccountId: String(s.suggestedDestinationAccountId) } : {}),
      ...(type !== 'transfer' && s.suggestedCategoryId ? { categoryId: String(s.suggestedCategoryId) } : {}),
    },
  }
}

export type RuleDraft = { bank: string; sender: string; include: string; exclude: string; accountId: string; active: boolean }
export type RuleErrors = Partial<Record<'bank' | 'sender' | 'include' | 'exclude', string>>
export const emptyRule: RuleDraft = { bank: '', sender: '', include: '', exclude: '', accountId: '', active: true }

export function validateRule(d: RuleDraft): RuleErrors {
  const e: RuleErrors = {}
  if (!d.bank.trim()) e.bank = 'Escribe el nombre del banco.'
  else if (d.bank.trim().length > 100) e.bank = 'Máximo 100 caracteres.'
  if (!d.sender.trim()) e.sender = 'Escribe el correo o dominio del remitente.'
  else if (d.sender.trim().length > 500) e.sender = 'Máximo 500 caracteres.'
  if (d.include.trim().length > 500) e.include = 'Máximo 500 caracteres.'
  if (d.exclude.trim().length > 500) e.exclude = 'Máximo 500 caracteres.'
  return e
}

export const ruleBody = (d: RuleDraft, id?: number) => ({
  id, bankLabel: d.bank.trim(), senderPattern: d.sender.trim(), subjectIncludeKeywords: d.include.trim() || null, subjectExcludeKeywords: d.exclude.trim() || null,
  defaultAccountId: d.accountId ? Number(d.accountId) : null, isActive: d.active,
})
