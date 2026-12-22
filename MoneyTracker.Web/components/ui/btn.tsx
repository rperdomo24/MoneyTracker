import type { ComponentProps } from 'react'
import { cx } from '@/lib/cx'

type Props = ComponentProps<'button'> & { v?: 'soft' | 'primary' | 'lime' | 'ghost' | 'danger'; size?: 'sm' | 'md' }

export const Btn = ({ v = 'soft', size = 'md', className, type = 'button', ...p }: Props) => (
  <button
    type={type}
    className={cx(
      'inline-flex items-center justify-center gap-2 font-semibold rounded-2xl transition active:scale-[.98] disabled:opacity-40 whitespace-nowrap',
      size === 'sm' ? 'h-9 px-3.5 text-[13px]' : 'h-11 px-5 text-[15px]',
      v === 'primary' && 'bg-brand text-white hover:bg-brand2',
      v === 'lime' && 'bg-lime text-[#0b2a22] hover:brightness-95',
      v === 'soft' && 'bg-soft text-ink hover:bg-line',
      v === 'ghost' && 'text-ink hover:bg-soft',
      v === 'danger' && 'bg-neg text-white',
      className,
    )}
    {...p}
  />
)
