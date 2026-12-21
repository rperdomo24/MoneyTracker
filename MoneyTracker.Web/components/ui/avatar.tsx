import type { ReactNode } from 'react'

const palette = ['#0b4a3e', '#c9772b', '#4a6fa5', '#8c6bb0', '#2f8f9d', '#d2556b', '#7c8b3a']

export const Avatar = ({ name = '?', color, size = 44, icon }: { name?: string; color?: string; size?: number; icon?: ReactNode }) => {
  const c = color || palette[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % palette.length]
  return (
    <div className="grid place-items-center rounded-2xl shrink-0 font-bold text-white" style={{ width: size, height: size, background: c, fontSize: size * 0.38 }} aria-hidden="true">
      {icon || name.trim()[0]?.toUpperCase()}
    </div>
  )
}
