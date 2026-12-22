// value is 0..1 (above 1 paints the ring red).
export function Ring({ value, size = 120, label, sub, color = 'rgb(var(--brand2))' }: { value: number; size?: number; label: string; sub?: string; color?: string }) {
  const r = size / 2 - 10
  const c = 2 * Math.PI * r
  const v = Math.min(1, value)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label} ${sub || ''}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--soft))" strokeWidth="12" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={value > 1 ? 'rgb(var(--neg))' : color} strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="num font-extrabold text-[22px] leading-none">{label}</div>
        {sub && <div className="text-mute text-[12px] mt-1">{sub}</div>}
      </div>
    </div>
  )
}
