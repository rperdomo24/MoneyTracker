'use client'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { IconBtn } from './icon-btn'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  // Called on Esc / outside click; call event.preventDefault() to keep the sheet open (e.g. "discard changes?").
  onEscapeKeyDown?: (event: Event) => void
}

export function Sheet({ open, onOpenChange, title, children, footer, wide, onEscapeKeyDown }: Props) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="overlay fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" />
        <D.Content onEscapeKeyDown={onEscapeKeyDown} onPointerDownOutside={onEscapeKeyDown} aria-describedby={undefined}
          className={cx('sheet fixed z-50 bg-bg flex flex-col shadow-pop outline-none',
            'inset-x-0 bottom-0 max-h-[92vh] rounded-t-4xl sm:rounded-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none',
            wide ? 'sm:w-[480px]' : 'sm:w-[420px]')}>
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <D.Title className="text-[20px] font-bold tracking-tight">{title}</D.Title>
            <D.Close asChild><IconBtn label="Cerrar"><X size={20} /></IconBtn></D.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 pb-6">{children}</div>
          {footer && <div className="px-6 py-4 border-t border-line flex gap-2 justify-end">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
