'use client'
import { Plus } from 'lucide-react'
import { useEffect } from 'react'
import { cx } from '@/lib/cx'
import { useQuickActions, type QuickAction } from './quick-actions'

export function Fab({ pinned, open, setOpen, run }: { pinned: boolean; open: boolean; setOpen: (o: boolean) => void; run: (a: QuickAction) => void }) {
  const actions = useQuickActions()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])
  return (
    <>
      {open && <div className="fixed inset-0 z-[35] bg-black/30 backdrop-blur-[1px]" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className={cx('fixed z-[36] flex flex-col items-end gap-3 bottom-24 lg:bottom-8 right-4 lg:right-8', pinned && 'xl:right-[392px]', !open && 'pointer-events-none lg:pointer-events-auto')}>
        {open && (
          <div className="flex flex-col items-end gap-2" role="menu">
            {actions.map((a, i) => (
              <button key={a.key} type="button" role="menuitem" onClick={() => { setOpen(false); run(a) }} style={{ animation: `fade .18s ${i * 25}ms both` }}
                className="flex items-center gap-3 pl-4 pr-1.5 h-12 rounded-full bg-card shadow-pop font-semibold text-[14px] hover:bg-soft">
                {a.label}<span className="w-9 h-9 rounded-full bg-brand2/12 text-brand2 grid place-items-center"><a.icon size={18} /></span>
              </button>
            ))}
          </div>
        )}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Cerrar accesos rápidos' : 'Accesos rápidos'}
          className={cx('hidden lg:grid w-14 h-14 rounded-full bg-brand2 text-white place-items-center shadow-pop transition hover:scale-105', open && 'rotate-45')}>
          <Plus size={26} strokeWidth={2.5} />
        </button>
      </div>
    </>
  )
}
