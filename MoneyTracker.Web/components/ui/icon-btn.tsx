import type { ComponentProps } from 'react'
import { cx } from '@/lib/cx'

export const IconBtn = ({ label, className, type = 'button', ...p }: ComponentProps<'button'> & { label: string }) => (
  <button type={type} aria-label={label} title={label} className={cx('grid place-items-center w-10 h-10 rounded-full hover:bg-soft transition', className)} {...p} />
)
