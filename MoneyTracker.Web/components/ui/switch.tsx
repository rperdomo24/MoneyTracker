'use client'
import { cx } from '@/lib/cx'

export const Switch = ({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className={cx('relative w-11 h-6 rounded-full shrink-0 transition', checked ? 'bg-brand2' : 'bg-line')}>
    <span className={cx('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
  </button>
)
