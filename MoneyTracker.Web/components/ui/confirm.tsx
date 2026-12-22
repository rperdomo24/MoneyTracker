'use client'
import * as D from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { Btn } from './btn'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; body: ReactNode; ok: string; onOk: () => void; danger?: boolean; cancel?: string }

export function Confirm({ open, onOpenChange, title, body, ok, onOk, danger, cancel = 'Seguir editando' }: Props) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="overlay fixed inset-0 z-[60] bg-black/40" />
        <D.Content aria-describedby={undefined} className="fixed z-[61] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(400px,92vw)] bg-card rounded-3xl p-6 shadow-pop">
          <D.Title className="text-lg font-bold">{title}</D.Title>
          <p className="text-mute mt-2">{body}</p>
          <div className="flex justify-end gap-2 mt-6">
            <D.Close asChild><Btn>{cancel}</Btn></D.Close>
            <Btn v={danger ? 'danger' : 'primary'} onClick={() => { onOk(); onOpenChange(false) }}>{ok}</Btn>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
