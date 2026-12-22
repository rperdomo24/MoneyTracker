import type { ReactNode } from 'react'
import { cx } from '@/lib/cx'

const tones = { soft: 'bg-soft text-mute', warn: 'bg-warn/15 text-warn', neg: 'bg-neg/12 text-neg', pos: 'bg-pos/12 text-pos', brand: 'bg-brand/10 text-brand2 dark:text-lime' }

export const Pill = ({ tone = 'soft', children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) => (
  <span className={cx('inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap', tones[tone], className)}>{children}</span>
)
