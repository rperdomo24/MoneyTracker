import { ArrowLeftRight, Scale } from 'lucide-react'
import { CATEGORY_ICONS, FALLBACK_CATEGORY_ICON } from '@/lib/api/icons'
import type { Transaction } from '@/lib/api/types'
import { kindOf } from '@/lib/transactions'

export function TxIcon({ t, size = 44 }: { t: Transaction; size?: number }) {
  const kind = kindOf(t)
  const Icon = kind === 'transfer' ? ArrowLeftRight : kind === 'adjustment' ? Scale : (t.category?.icon && CATEGORY_ICONS[t.category.icon]) || FALLBACK_CATEGORY_ICON
  const plain = kind === 'transfer' || kind === 'adjustment'
  const color = plain ? undefined : t.category?.color || undefined
  return (
    <div className={`grid place-items-center rounded-2xl shrink-0 ${plain ? 'bg-soft text-ink' : 'text-white bg-brand2'}`} style={{ width: size, height: size, background: color }} aria-hidden="true">
      <Icon size={size * 0.46} />
    </div>
  )
}
