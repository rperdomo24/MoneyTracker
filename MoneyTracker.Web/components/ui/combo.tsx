'use client'
import * as Pop from '@radix-ui/react-popover'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { cloneElement, forwardRef, useEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { cx } from '@/lib/cx'
import type { ComboItem } from '@/lib/combo'
import { norm } from '@/lib/pickers'
import { Avatar } from './avatar'
import { Btn } from './btn'
import { Sheet } from './sheet'

// Popover next to the trigger on desktop, sheet from the bottom on a phone. The server snapshot is "phone", so the
// first client render matches the server HTML and the real answer arrives right after hydration.
const DESKTOP = '(min-width: 640px)'
const subscribe = (cb: () => void) => {
  if (typeof matchMedia === 'undefined') return () => {}
  const m = matchMedia(DESKTOP)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
const useDesktop = () => useSyncExternalStore(subscribe, () => typeof matchMedia !== 'undefined' && matchMedia(DESKTOP).matches, () => false)

export function ComboShell({ trigger, title, open, setOpen, children, width = 360 }: { trigger: ReactElement<ComponentProps<'button'>>; title: string; open: boolean; setOpen: (o: boolean) => void; children: ReactNode; width?: number }) {
  const desktop = useDesktop()
  if (desktop) {
    return (
      <Pop.Root open={open} onOpenChange={setOpen}>
        <Pop.Trigger asChild>{trigger}</Pop.Trigger>
        <Pop.Portal>
          <Pop.Content align="start" sideOffset={8} collisionPadding={12} style={{ width, maxHeight: 'min(560px, var(--radix-popover-content-available-height))' }}
            className="overlay z-50 bg-card rounded-3xl shadow-pop border border-line p-3 outline-none flex flex-col" onOpenAutoFocus={e => e.preventDefault()}>
            <div className="text-[13px] font-bold text-mute px-1 pb-2 shrink-0">{title}</div>
            <div className="flex flex-col min-h-0 flex-1">{children}</div>
          </Pop.Content>
        </Pop.Portal>
      </Pop.Root>
    )
  }
  return <>{cloneElement(trigger, { onClick: () => setOpen(true) })}<Sheet open={open} onOpenChange={setOpen} title={title}>{children}</Sheet></>
}

type ListProps = { items: ComboItem[]; placeholder: string; empty?: string; searchable?: boolean } & (
  | { multi: true; value: number[]; onPick: (id: number) => void; onDone: (clear?: 'clear') => void }
  | { multi?: false; value: number | null; onPick: (id: number) => void; onDone?: undefined }
)

// Searchable list: the search box has focus right away; ↑ ↓ move, Enter picks. Multi mode shows checkboxes, removable chips and "Aplicar (N)".
export function OptionList(props: ListProps) {
  const { items, placeholder, empty = 'Sin resultados', searchable = true } = props
  const multi = props.multi === true
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!searchable) return; const t = setTimeout(() => input.current?.focus(), 50); return () => clearTimeout(t) }, [searchable])
  const selected: number[] = props.multi ? props.value : props.value == null ? [] : [props.value]
  const flat = q ? items.filter(i => norm(`${i.label} ${i.sub ?? ''} ${i.parent ?? ''}`).includes(norm(q))) : items
  useEffect(() => { list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView?.({ block: 'nearest' }) }, [active])
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(flat.length - 1, a + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
    if (e.key === 'Enter' && flat[active]) { e.preventDefault(); props.onPick(flat[active].id) }
  }
  let lastGroup: string | null = null
  return (
    <div className="flex flex-col min-h-0 flex-1">
      {searchable && (
        <label className="relative block shrink-0">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" aria-hidden="true" />
          <span className="sr-only">{placeholder}</span>
          <input ref={input} value={q} onChange={e => { setQ(e.target.value); setActive(0) }} onKeyDown={onKey} placeholder={placeholder} role="combobox" aria-expanded="true" aria-controls="opt-list"
            aria-activedescendant={flat[active] ? `opt-${active}` : undefined} className="w-full h-11 pl-10 pr-3 rounded-2xl bg-soft outline-none text-[16px] sm:text-[15px] placeholder:text-mute" />
        </label>
      )}
      {multi && selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2 shrink-0 max-h-20 overflow-y-auto">
          {selected.map(id => {
            const it = items.find(x => x.id === id)
            return it ? <button key={id} type="button" onClick={() => props.onPick(id)} aria-label={`Quitar ${it.label}`} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1.5 rounded-full bg-brand2/10 text-brand2 text-[12px] font-semibold">{it.label}<X size={13} aria-hidden="true" /></button> : null
          })}
        </div>
      )}
      <div ref={list} id="opt-list" role="listbox" aria-multiselectable={multi || undefined} className="mt-2 min-h-[120px] max-h-[min(52vh,380px)] sm:max-h-none flex-1 overflow-y-auto -mx-1 px-1">
        {flat.length ? flat.map((it, i) => {
          const head = !q && it.group !== lastGroup ? (lastGroup = it.group) : null
          const on = selected.includes(it.id)
          const Icon = it.icon
          return (
            <div key={it.id}>
              {head && <div className="text-[11px] font-bold uppercase tracking-wide text-mute px-2 pt-3 pb-1.5">{head}</div>}
              <button id={`opt-${i}`} data-i={i} type="button" role="option" aria-selected={on} onClick={() => props.onPick(it.id)} onMouseMove={() => setActive(i)}
                className={cx('w-full flex items-center gap-3 py-2 pr-2 rounded-xl text-left', it.indent && !q ? 'pl-8' : 'pl-2', i === active && 'bg-soft')}>
                {multi && <span className={cx('w-5 h-5 rounded-md border-2 grid place-items-center shrink-0', on ? 'bg-brand2 border-brand2 text-white' : 'border-line')}>{on && <Check size={13} strokeWidth={3} aria-hidden="true" />}</span>}
                {(Icon || it.color) && <Avatar size={30} color={it.color} name={it.label} icon={Icon ? <Icon size={14} /> : undefined} />}
                <span className="flex-1 min-w-0">
                  <span className={cx('block truncate text-[14px]', on && 'font-semibold')}>{it.label}</span>
                  {(it.sub || (q && it.parent)) && <span className="block truncate text-[12px] text-mute">{q && it.parent ? `en ${it.parent}` : it.sub}</span>}
                </span>
                {it.meta != null && <span className={cx('num text-[13px] font-semibold', it.metaNeg ? 'text-neg' : 'text-mute')}>{it.meta}</span>}
                {it.count != null && <span className={cx('min-w-[24px] h-5 px-1.5 rounded-full text-[11px] font-bold grid place-items-center num', it.count ? 'bg-soft text-ink' : 'text-mute/60')}>{it.count}</span>}
                {!multi && on && <Check size={17} className="text-brand2" aria-hidden="true" />}
              </button>
            </div>
          )
        }) : <p className="p-6 text-center text-mute text-[14px]">{empty}{q ? ` para “${q}”` : ''}</p>}
      </div>
      {props.onDone && (
        <div className="flex items-center gap-2 pt-3 mt-2 border-t border-line shrink-0">
          {selected.length > 0 && <button type="button" onClick={() => props.onDone?.('clear')} className="text-[13px] font-semibold text-mute px-2 h-9">Quitar todo</button>}
          <span className="flex-1" />
          <Btn size="sm" v="primary" onClick={() => props.onDone?.()}>{selected.length ? `Aplicar (${selected.length})` : 'Listo'}</Btn>
        </div>
      )}
    </div>
  )
}

type ChipProps = ComponentProps<'button'> & { icon: React.ElementType; label: string; active: boolean; onClear: () => void }

// Rounded chip that shows the chosen value ("Café", "2 categorías") and an × to clear it.
export const ChipTrigger = forwardRef<HTMLButtonElement, ChipProps>(({ icon: Icon, label, active, onClear, ...p }, ref) => (
  <span className={cx('inline-flex items-center h-9 rounded-full text-[13px] font-semibold transition', active ? 'bg-brand2 text-white' : 'bg-card shadow-card hover:bg-soft')}>
    <button ref={ref} type="button" {...p} className="inline-flex items-center gap-1.5 h-full pl-3 pr-2 rounded-full">
      <Icon size={15} aria-hidden="true" /><span className="max-w-[180px] truncate">{label}</span><ChevronDown size={15} className="opacity-70" aria-hidden="true" />
    </button>
    {active && <button type="button" onClick={onClear} aria-label="Quitar filtro" className="h-full pr-2.5 pl-0.5 opacity-80 hover:opacity-100 rounded-full"><X size={14} aria-hidden="true" /></button>}
  </span>
))
ChipTrigger.displayName = 'ChipTrigger'
