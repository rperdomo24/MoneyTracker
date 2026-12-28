'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api/client'
import { reviewSuggestions, type EmailItem, type EmailSuggestion } from '@/lib/api/email-import'
import { useAccounts } from '@/lib/api/queries'
import { fdate } from '@/lib/dates'
import { money } from '@/lib/money'
import { suggestionType } from '@/lib/email-import'

const TYPE_NAMES = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia' } as const

// A movement already saved for this money (the other email of a transfer). No match is a 200 with an empty body.
async function findMatch(accountId: number, amount: number, dateLocal: string) {
  const { data, response } = (await api.GET('/api/v1/transactions/transfers/match', { params: { query: { accountId, amount, dateLocal } } })) as { data?: { name?: string | null; date?: string }; response: Response }
  return response.ok ? data || null : null
}

function Suggestion({ s }: { s: EmailSuggestion }) {
  const accounts = useAccounts()
  const type = suggestionType(s)
  const match = useQuery({
    queryKey: ['email-match', s.suggestedAccountId, s.amount, s.dateLocal],
    enabled: type !== 'expense' && !!s.suggestedAccountId,
    queryFn: () => findMatch(s.suggestedAccountId!, Math.abs(s.amount), s.dateLocal),
  }).data
  const account = (id: number | null | undefined, hint: string | undefined) =>
    accounts.data?.find(a => a.id === id)?.name ?? (hint ? `Sin identificar (termina en ${hint})` : 'Sin identificar')
  const rows: [string, string][] = [
    ['Tipo', TYPE_NAMES[type]],
    ['Monto', money(Math.abs(s.amount))],
    [type === 'transfer' ? 'Desde' : 'Cuenta', account(s.suggestedAccountId, s.accountHint)],
    ...(type === 'transfer' ? [['Hacia', account(s.suggestedDestinationAccountId, s.destinationAccountHint)] as [string, string]] : []),
    ['Fecha', fdate(s.dateLocal.slice(0, 10))],
    ['Comercio', s.merchant || '—'],
    ['Detalle', s.description || '—'],
    ...(s.confidence ? [['Confianza de la lectura', `${Math.round(s.confidence * 100)} %`] as [string, string]] : []),
  ]
  return (
    <div className="flex flex-col gap-2">
      {match && <p className="font-semibold text-neg">Ojo: parece ya registrado como “{match.name}” ({fdate((match.date ?? s.dateLocal).slice(0, 10))}).</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents"><dt className="text-mute">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>
        ))}
      </dl>
    </div>
  )
}

export function EmailDetail({ email }: { email: EmailItem }) {
  const review = useQuery({ queryKey: ['email-review', email.id], queryFn: () => reviewSuggestions([email.id]) })
  return (
    <div className="mt-3 pt-3 border-t border-line flex flex-col gap-3 text-[13px]">
      {review.isPending ? <p className="text-mute" role="status">Leyendo…</p>
        : review.isError ? <p role="alert" className="text-neg font-semibold">{review.error.message}</p>
          : review.data[0]?.items.map((s, i) => <Suggestion key={i} s={s} />)}
      <div>
        <div className="text-mute break-words">De {email.from}</div>
        {/* Bank text is untrusted: React renders it as plain text. */}
        <pre className="mt-1 max-h-52 overflow-auto whitespace-pre-wrap break-words font-sans rounded-xl bg-card p-3">{email.bodyText}</pre>
      </div>
    </div>
  )
}
