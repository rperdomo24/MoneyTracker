'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { toast } from 'sonner'
import { Btn, DatePick, Err, Field, Input, Required, Seg, Sheet } from '@/components/ui'
import { api } from '@/lib/api/client'
import { keys, send, unwrap, useAccounts, useCategories, useMerchants } from '@/lib/api/queries'
import type { Category, Transaction } from '@/lib/api/types'
import { cx } from '@/lib/cx'
import { cleanMoney, money } from '@/lib/money'
import { useAccountUsage, useCategoryUsage } from '@/lib/api/usage'
import { kindOf } from '@/lib/transactions'
import {
  amountNumber, emptyForm, formFromTransaction, isDirty, toTransactionBody, toTransferBody, validateForm, type FormErrors, type FormState, type TxType,
} from '@/lib/tx-form'
import { Attachments } from './attachments'
import { AccountPick, QuickAccounts } from './account-pick'
import { AttachNew, LinkPick, NO_EXTRAS, saveExtras, type Extras } from './new-tx-extras'
import { CategoryPick } from './category-pick'
import { MerchantInput } from './merchant-input'
import { useDirtyClose } from './use-dirty-close'
import { useTxActions } from './use-tx-actions'

// `prefill` fills fields of a new movement (e.g. from an imported email); `onSaved` runs once it has been created.
export type FormRequest = { type?: TxType; tx?: Transaction; accountId?: number; toAccountId?: number; amount?: string; prefill?: Partial<FormState>; recurring?: { id: number; nextDate: string }; onSaved?: () => void; askAccount?: boolean }

const LAST_ACCOUNT = 'mt:lastAccount'
const lastAccount = () => { try { return localStorage.getItem(LAST_ACCOUNT) ?? '' } catch { return '' } }
const TYPE_NAMES: Record<TxType, string> = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia' }

export function TxFormSheet({ request, close }: { request: FormRequest; close: () => void }) {
  const qc = useQueryClient()
  const { deleteTxs, duplicateTx } = useTxActions()
  const editing = request.tx
  const accountUsage = useAccountUsage()
  const categoryUsage = useCategoryUsage()
  const editingKind = editing ? kindOf(editing) : null
  const accounts = useAccounts()
  const categories = useCategories()
  const merchants = useMerchants()

  // A transfer is two rows; the other leg tells us the destination account.
  const pair = useQuery({
    queryKey: ['transaction-pair', editing?.id],
    enabled: editingKind === 'transfer',
    queryFn: () => unwrap(api.GET('/api/v1/transactions/{id}/with-pair', { params: { path: { id: editing!.id! } } })),
  })

  const initial = (): FormState => {
    if (!editing) return { ...emptyForm(request.type ?? 'expense'), accountId: request.accountId ? String(request.accountId) : '', toAccountId: request.toAccountId ? String(request.toAccountId) : '', amount: request.amount ?? '', ...request.prefill }
    return formFromTransaction(editing, editingKind === 'transfer' ? 'transfer' : editingKind === 'income' ? 'income' : 'expense')
  }
  const [start, setStart] = useState(initial)
  const [state, setState] = useState<FormState>(start)
  const [errors, setErrors] = useState<FormErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [extras, setExtras] = useState<Extras>(NO_EXTRAS)
  // null = not touched: the section is open when something inside has a value.
  const [more, setMore] = useState<boolean | null>(null)
  const [addingNote, setAddingNote] = useState(false)
  const titleInput = useRef<HTMLInputElement>(null)
  const suggested = useRef('')

  const visibleAccounts = (accounts.data ?? []).filter(a => !a.isHidden || String(a.id) === state.accountId)
  // Defaults are derived while rendering, so they still apply if accounts finish loading after the form opened.
  const eff: FormState = {
    ...state,
    accountId: state.accountId || (editing || request.askAccount ? '' : visibleAccounts.find(a => String(a.id) === lastAccount())?.id?.toString() ?? visibleAccounts[0]?.id?.toString() ?? ''),
    toAccountId: state.toAccountId || (editingKind === 'transfer' ? String(pair.data?.pairedTransaction?.accountId ?? '') : ''),
  }
  // For a transfer, the edited row may be either leg: show origin -> destination regardless.
  const sourceIsThisRow = editing ? (editing.amount ?? 0) < 0 : true
  const shown: FormState = editingKind === 'transfer' && !sourceIsThisRow ? { ...eff, accountId: eff.toAccountId, toAccountId: eff.accountId } : eff

  // Compare the raw state (not the derived defaults) so merely opening the form is never "dirty".
  const dirty = isDirty(state, start) || extras.files.length > 0 || !!extras.link
  const [requestClose, discardDialog] = useDirtyClose(dirty, close)
  const set = (patch: Partial<FormState>) => { setState(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  // Shown values can be swapped for transfer legs; map patches back onto the stored fields.
  const patchShown = (patch: Partial<FormState>) => {
    if (!(editingKind === 'transfer' && !sourceIsThisRow)) return set(patch)
    const { accountId, toAccountId, ...rest } = patch
    set({ ...rest, ...(accountId !== undefined ? { toAccountId: accountId } : {}), ...(toAccountId !== undefined ? { accountId: toAccountId } : {}) })
  }

  // Choosing a merchant offers its name as the description, selected so typing replaces it.
  function suggestTitle(name: string, focus: boolean) {
    if (shown.title.trim() && shown.title !== suggested.current) return
    suggested.current = name
    flushSync(() => patchShown({ title: name }))
    if (focus) { titleInput.current?.focus(); titleInput.current?.select() }
  }

  async function resolveMerchantId(name: string): Promise<number | null> {
    const wanted = name.trim().toLocaleLowerCase('es')
    if (!wanted) return null
    const find = (list: { id?: number; name?: string }[]) => list.find(m => (m.name ?? '').trim().toLocaleLowerCase('es') === wanted)?.id ?? null
    const known = find(merchants.data ?? [])
    if (known) return known
    await send(api.POST('/api/v1/merchants', { body: { name: name.trim() } }))
    // Creating returns only ok/fail, so look the new merchant up by name.
    const fresh = await qc.fetchQuery({ queryKey: keys.merchants, queryFn: () => unwrap(api.GET('/api/v1/merchants')), staleTime: 0 })
    return find(fresh)
  }

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: keys.transactions }), qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.merchants }), qc.invalidateQueries({ queryKey: keys.dashboard })])

  async function save(another: boolean) {
    const found = validateForm(shown)
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    setServerError('')
    try {
      const amountText = money(amountNumber(shown.amount))
      if (shown.type === 'transfer') {
        if (editing) {
          const body = { transactionId: editing.id!, amount: amountNumber(shown.amount), date: editing.date && shown.date === start.date ? editing.date : `${shown.date}T00:00:00`, description: shown.notes.trim() }
          const prev = { transactionId: editing.id!, amount: Math.abs(editing.amount ?? 0), date: editing.date!, description: editing.description ?? '' }
          await send(api.PUT('/api/v1/transactions/transfers', { body }))
          toast.success('Transferencia actualizada', { action: { label: 'Deshacer', onClick: () => void send(api.PUT('/api/v1/transactions/transfers', { body: prev })).then(refresh).catch(e => toast.error(e.message)) } })
        } else {
          await send(api.POST('/api/v1/transactions/transfers', { body: toTransferBody(shown) }))
          toast.success(`Transferencia de ${amountText} guardada`)
        }
      } else {
        const category = (categories.data ?? []).find(c => String(c.id) === shown.categoryId) as Category | undefined
        const merchantId = await resolveMerchantId(shown.merchant)
        const body = toTransactionBody(shown, { merchantId, category, original: editing })
        if (editing) {
          const prevCategory = (categories.data ?? []).find(c => c.id === editing.categoryId)
          const prev = toTransactionBody(start, { merchantId: editing.merchantId ?? null, category: prevCategory, original: editing })
          await send(api.PUT('/api/v1/transactions/{id}', { params: { path: { id: editing.id! } }, body }))
          toast.success('Movimiento actualizado', { action: { label: 'Deshacer', onClick: () => void send(api.PUT('/api/v1/transactions/{id}', { params: { path: { id: editing.id! } }, body: prev })).then(refresh).catch(e => toast.error(e.message)) } })
        } else if (request.recurring) {
          // Registered through the recurring item, which also moves it to its next date.
          await send(api.POST('/api/v1/recurring-transactions/{id}/register', {
            params: { path: { id: request.recurring.id } },
            body: { nextDate: request.recurring.nextDate, date: body.date!, amount: body.amount!, accountId: body.accountId!, categoryId: body.categoryId!, merchantId, name: body.name, description: body.description },
          }))
          await Promise.all([qc.invalidateQueries({ queryKey: keys.recurring }), qc.invalidateQueries({ queryKey: keys.calendar })])
          toast.success(`${TYPE_NAMES[shown.type]} de ${amountText} registrado`)
        } else {
          const created = await send(api.POST('/api/v1/transactions', { body }))
          // The movement is already saved: a failure here is reported, never retried as a second movement.
          const failed = await saveExtras(Number(created.headers.get('x-created-id')), extras, body)
          if (failed) toast.error(`Movimiento guardado, pero ${failed}`)
          if (extras.link) await Promise.all([qc.invalidateQueries({ queryKey: keys.goals }), qc.invalidateQueries({ queryKey: keys.loans })])
          toast.success(`${TYPE_NAMES[shown.type]} de ${amountText} guardado`)
        }
      }
      try { localStorage.setItem(LAST_ACCOUNT, shown.accountId) } catch { /* not persisted in private mode */ }
      await refresh()
      if (!editing) request.onSaved?.()
      if (another && !editing) { const next = { ...eff, amount: '', merchant: '', notes: '', title: '' }; setState(next); setStart(next); setErrors({}); setExtras(NO_EXTRAS); setMore(null); setAddingNote(false) } else close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  // Delete / duplicate act on the saved movement, so unsaved edits are dropped with the sheet.
  async function act(run: () => Promise<boolean>) {
    setBusy(true)
    const done = await run()
    setBusy(false)
    if (done) close()
  }

  const isTransfer = shown.type === 'transfer'
  const lockedAccounts = editingKind === 'transfer'
  const canExtend = !editing && !request.recurring && !isTransfer
  const moreOpen = more ?? !!(shown.notes || extras.link)
  const title = editing ? (isTransfer ? 'Editar transferencia' : 'Editar movimiento') : 'Nuevo movimiento'

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={title}
      footer={<>
        {editing && (
          <>
            <Btn v="danger" disabled={busy} onClick={() => void act(() => deleteTxs([editing]))}>Eliminar</Btn>
            <Btn v="ghost" disabled={busy} onClick={() => void act(() => duplicateTx(editing))}>Duplicar</Btn>
          </>
        )}
        {!editing && !request.recurring && <Btn v="ghost" disabled={busy} onClick={() => void save(true)}>Guardar y otro</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save(false)} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discardDialog}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save(false) }}>
        {!editing && !request.recurring && <Seg value={shown.type} onChange={type => { set({ type, categoryId: '' }); setExtras(x => ({ ...x, link: '' })) }} options={[['expense', 'Gasto'], ['income', 'Ingreso'], ['transfer', 'Transferencia']] as const} className="w-full [&>button]:flex-1" />}
        <div>
          <div className="text-center text-[13px] font-semibold text-mute" aria-hidden="true">Monto<Required /></div>
          <label className="block text-center">
            <span className="sr-only">Monto</span>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-[28px] font-bold text-mute">$</span>
              <input autoFocus aria-label="Monto" inputMode="decimal" value={shown.amount} onChange={e => patchShown({ amount: cleanMoney(e.target.value) })} placeholder="0.00" aria-invalid={!!errors.amount}
                className="num w-full max-w-[260px] bg-transparent text-center text-[52px] font-extrabold tracking-tight outline-none focus-visible:outline-none placeholder:text-line" />
            </div>
          </label>
          <div className="text-center"><Err>{errors.amount}</Err></div>
          {canExtend && <AttachNew value={extras} onChange={setExtras} />}
        </div>
        {editing?.id && <Field label="Adjuntos"><Attachments transactionId={editing.id} /></Field>}
        <Field label={isTransfer ? 'Desde' : 'Cuenta'} required>
          <div className={cx(lockedAccounts && 'pointer-events-none opacity-60')}>
            <AccountPick label={isTransfer ? 'Cuenta de origen' : 'Cuenta'} value={shown.accountId} onChange={id => patchShown({ accountId: id })} accounts={accounts.data ?? []} usage={accountUsage} exclude={isTransfer ? shown.toAccountId : undefined} />
            {!isTransfer && !lockedAccounts && <QuickAccounts value={shown.accountId} onChange={id => patchShown({ accountId: id })} accounts={accounts.data ?? []} usage={accountUsage} />}
          </div>
          <Err>{errors.account}</Err>
        </Field>
        {isTransfer ? (
          <Field label="Hacia" required>
            <div className={cx(lockedAccounts && 'pointer-events-none opacity-60')}><AccountPick label="Cuenta de destino" placeholder="Elige la cuenta destino" value={shown.toAccountId} onChange={id => patchShown({ toAccountId: id })} accounts={accounts.data ?? []} usage={accountUsage} exclude={shown.accountId} /></div>
            <Err>{errors.toAccount}</Err>
          </Field>
        ) : (
          <>
            <Field label="Categoría" required>
              <CategoryPick value={shown.categoryId} onChange={id => patchShown({ categoryId: id })} categories={categories.data ?? []} usage={categoryUsage} income={shown.type === 'income'} />
              <Err>{errors.category}</Err>
            </Field>
            <Field label="Descripción"><Input ref={titleInput} aria-label="Descripción" value={shown.title} onChange={e => patchShown({ title: e.target.value })} onFocus={e => { if (e.target.value === suggested.current) e.target.select() }} maxLength={100} placeholder="¿Qué fue? Ej. Cena de cumpleaños" /></Field>
            <Field label="Comercio"><MerchantInput value={shown.merchant} onChange={merchant => patchShown({ merchant })} onPick={suggestTitle} merchants={merchants.data ?? []} /></Field>
          </>
        )}
        <Field label="Fecha">
          <DatePick value={shown.date} onChange={date => patchShown({ date })} />
          <Err>{errors.date}</Err>
        </Field>
        <div>
          <button type="button" aria-expanded={moreOpen} onClick={() => setMore(!moreOpen)} className="flex items-center gap-1.5 text-[14px] font-bold py-2">
            Más opciones<ChevronDown size={16} aria-hidden="true" className={cx('transition', moreOpen && 'rotate-180')} />
          </button>
          {moreOpen && (
            <div className="flex flex-col gap-4 mt-2">
              {addingNote || shown.notes ? (
                <Field label="Nota">
                  <textarea aria-label="Nota" autoFocus={addingNote} rows={3} value={shown.notes} onChange={e => patchShown({ notes: e.target.value })} maxLength={255}
                    className="w-full p-4 rounded-2xl bg-card shadow-card ring-1 ring-line outline-none text-[15px] resize-y" />
                </Field>
              ) : <button type="button" onClick={() => setAddingNote(true)} className="self-start text-[14px] font-semibold text-brand2 dark:text-lime">+ Agregar nota</button>}
              {canExtend && <LinkPick value={extras} onChange={setExtras} income={shown.type === 'income'} />}
            </div>
          )}
        </div>
        <Err>{serverError}</Err>
        {/* lets Enter submit from any field */}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
