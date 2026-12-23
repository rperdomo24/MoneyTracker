'use client'
import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Async, Avatar, Btn, Card, Confirm, Err, Field, Input, Pill, Sheet } from '@/components/ui'
import { useDirtyClose } from '@/components/tx/use-dirty-close'
import { api } from '@/lib/api/client'
import { keys, send, useMerchants } from '@/lib/api/queries'
import type { Merchant } from '@/lib/api/types'
import { filterMerchants } from '@/lib/merchants'
import { money } from '@/lib/money'

type Open = { item?: Merchant } | null

function MerchantForm({ item, close }: { item?: Merchant; close: () => void }) {
  const qc = useQueryClient()
  const [name, setName] = useState(item?.name ?? '')
  const [nameError, setNameError] = useState<string>()
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [requestClose, discard] = useDirtyClose(name !== (item?.name ?? ''), close)

  async function run(task: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await task()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: keys.merchants })
      close()
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(false)
    }
  }
  function save() {
    if (!name.trim()) return setNameError('Escribe un nombre')
    const body = { name: name.trim(), isHidden: item?.isHidden ?? false }
    return run(() => send(item ? api.PUT('/api/v1/merchants/{id}', { params: { path: { id: item.id! } }, body: { ...body, id: item.id } }) : api.POST('/api/v1/merchants', { body })), item ? 'Comercio actualizado' : 'Comercio creado')
  }

  return (
    <Sheet open onOpenChange={o => { if (!o) requestClose() }} onEscapeKeyDown={e => { e.preventDefault(); requestClose() }} title={item ? 'Editar comercio' : 'Nuevo comercio'}
      footer={<>{item && <Btn v="danger" disabled={busy} onClick={() => setAsking(true)}>Eliminar</Btn>}<Btn v="primary" disabled={busy} onClick={() => void save()} className="flex-1 sm:flex-none">Guardar</Btn></>}>
      {discard}
      <form className="flex flex-col gap-6" onSubmit={e => { e.preventDefault(); void save() }}>
        <Field label="Nombre"><Input aria-label="Nombre" autoFocus value={name} maxLength={100} onChange={e => { setName(e.target.value); setNameError(undefined); setServerError('') }} invalid={!!nameError} /><Err>{nameError}</Err></Field>
        {!!item?.transactionCount && <Link href={`/movimientos?period=AllTime&q=${encodeURIComponent(item.name ?? '')}`} className="self-start text-[14px] font-semibold text-brand2 dark:text-lime">Ver sus movimientos</Link>}
        {item && <div><Btn size="sm" disabled={busy} onClick={() => void run(() => send(api.PUT('/api/v1/merchants/{id}/hidden', { params: { path: { id: item.id! } }, body: { isHidden: !item.isHidden } })), item.isHidden ? 'Comercio visible' : 'Comercio oculto')}>{item.isHidden ? 'Mostrar en las listas' : 'Ocultar de las listas'}</Btn></div>}
        <Err>{serverError}</Err>
        <button type="submit" hidden />
      </form>
      <Confirm open={asking} onOpenChange={setAsking} title="¿Eliminar este comercio?" body="Dejará de aparecer en las listas. Los movimientos que ya lo usan se quedan como están." ok="Eliminar" cancel="Cancelar" danger onOk={() => void run(() => send(api.DELETE('/api/v1/merchants/{id}', { params: { path: { id: item!.id! } } })), 'Comercio eliminado')} />
    </Sheet>
  )
}

export function Comercios() {
  const query = useMerchants()
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<Open>(null)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className="relative flex-1"><Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-mute" /><Input aria-label="Buscar comercio" placeholder="Buscar comercio" className="pl-10" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <Btn size="sm" v="primary" onClick={() => setOpen({})}><Plus size={15} />Comercio</Btn>
      </div>
      <Async query={query}>
        {all => {
          const list = filterMerchants(all, search)
          return (
            <>
              {list.length ? (
                <Card className="p-1.5">
                  {list.map(m => (
                    <button key={m.id} type="button" onClick={() => setOpen({ item: m })} aria-label={`Editar ${m.name}`} className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left hover:bg-soft/60 ${m.isHidden ? 'opacity-60' : ''}`}>
                      <Avatar size={40} name={m.name} />
                      <div className="flex-1 min-w-0"><div className="font-semibold flex items-center gap-2"><span className="truncate">{m.name}</span>{m.isHidden && <Pill>Oculto</Pill>}</div><div className="text-mute text-[12px]">{m.transactionCount ? `${m.transactionCount} ${m.transactionCount === 1 ? 'movimiento' : 'movimientos'}${m.totalSpent ? ` · ${money(m.totalSpent)} gastado` : ''}` : 'Sin movimientos'}</div></div>
                    </button>
                  ))}
                </Card>
              ) : <Card className="p-8 text-center text-mute">{all.length ? 'Ningún comercio coincide con la búsqueda.' : 'Aún no hay comercios.'}</Card>}
              {open && <MerchantForm key={open.item?.id ?? 'new'} item={open.item} close={() => setOpen(null)} />}
            </>
          )
        }}
      </Async>
    </div>
  )
}
