import { cx } from '@/lib/cx'
import { money } from '@/lib/money'

export type AmountType = 'income' | 'expense' | 'transfer' | 'adjustment'

// `value` is the absolute amount; the sign comes from `type`. Transfers and adjustments are never income/expense.
export const Amount = ({ value, type, className }: { value: number; type: AmountType; className?: string }) => {
  const m = money(Math.abs(value))
  if (type === 'income') return <span className={cx('num font-bold text-pos', className)}>+{m}</span>
  if (type === 'transfer') return <span className={cx('num font-semibold text-mute', className)}>{m}</span>
  if (type === 'adjustment') return <span className={cx('num font-semibold text-mute italic', className)}>±{m}</span>
  return <span className={cx('num font-bold', className)}>−{m}</span>
}
