import type { ComponentProps } from 'react'
import { cx } from '@/lib/cx'

export const Card = ({ className, ...p }: ComponentProps<'div'>) => <div className={cx('bg-card rounded-3xl shadow-card', className)} {...p} />
