import { cx } from '@/lib/cx'

const tones = { brand: 'bg-brand2', warn: 'bg-warn', neg: 'bg-neg', pos: 'bg-pos', lime: 'bg-lime' }

// value and marker are 0..1.
export const Bar = ({ value, tone = 'brand', marker, className, label, color }: { value: number; tone?: keyof typeof tones; marker?: number; className?: string; label?: string; color?: string | null }) => (
  <div className={cx('relative h-2 rounded-full bg-soft', className)} role="img" aria-label={label}>
    <div className={cx('absolute inset-y-0 left-0 rounded-full', !color && tones[tone])} style={{ width: Math.min(100, value * 100) + '%', background: color || undefined }} />
    {marker != null && <div className="absolute -top-1 -bottom-1 w-0.5 rounded bg-ink" style={{ left: marker * 100 + '%' }} />}
  </div>
)
