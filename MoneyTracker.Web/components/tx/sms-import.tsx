'use client'
import { useState } from 'react'
import { Btn, Card, Err, Sheet } from '@/components/ui'
import { analyzeText, type TextAnalysis } from '@/lib/api/text-import'
import { prefillFromSuggestion } from '@/lib/email-import'
import { money } from '@/lib/money'
import type { FormRequest } from './tx-form-sheet'

const MAX = 4000

// Paste a bank SMS or email: the API reads it and each movement found opens the form already filled.
export function SmsImportSheet({ close, openNew }: { close: () => void; openNew: (type: NonNullable<FormRequest['type']>, accountId: undefined, preset: Pick<FormRequest, 'prefill' | 'amount'>) => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [found, setFound] = useState<TextAnalysis | null>(null)

  async function analyze() {
    setBusy(true); setError(''); setFound(null)
    try { setFound(await analyzeText(text.trim())) } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo analizar el texto.') } finally { setBusy(false) }
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) close() }} title="Pegar SMS o correo">
      <div className="flex flex-col gap-4">
        <label className="block">
          <span className="sr-only">Texto</span>
          <textarea value={text} onChange={e => { setText(e.target.value); setFound(null) }} maxLength={MAX} rows={6} autoFocus placeholder="Pega aquí el mensaje de tu banco"
            className="w-full p-4 rounded-2xl bg-card shadow-card outline-none text-[15px] placeholder:text-mute resize-y" />
        </label>
        <Btn v="primary" disabled={busy || !text.trim()} onClick={() => void analyze()}>{busy ? 'Analizando…' : 'Analizar'}</Btn>
        <Err>{error}</Err>
        {found && (found.items.length === 0
          ? <p className="text-mute text-[14px]">No encontré ningún movimiento en este texto.</p>
          : (
            <Card className="p-1.5">
              <ul>
                {found.items.map((s, i) => (
                  <li key={i} className="flex items-center gap-3 p-3">
                    <div className="flex-1 min-w-0"><div className="font-semibold truncate">{s.merchant || s.description || 'Movimiento'}</div><div className="text-mute text-[13px]">{s.dateLocal.slice(0, 10)}</div></div>
                    <span className="num font-bold">{money(Math.abs(s.amount))}</span>
                    <Btn size="sm" v="primary" onClick={() => { const p = prefillFromSuggestion(s); close(); openNew(p.type, undefined, { prefill: p.prefill, amount: p.prefill.amount }) }}>Usar</Btn>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
      </div>
    </Sheet>
  )
}
