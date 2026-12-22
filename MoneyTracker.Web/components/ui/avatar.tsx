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

// The person: their stored photo (a data URL from the API) or, without one, a round initial.
export const UserAvatar = ({ name, src, size = 40 }: { name?: string | null; src?: string | null; size?: number }) =>
  src
    // eslint-disable-next-line @next/next/no-img-element -- a data URL from our own API; next/image has nothing to optimize
    ? <img src={src} alt="" width={size} height={size} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
    : <div className="grid place-items-center rounded-full shrink-0 font-bold text-white bg-brand" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">{name?.trim()[0]?.toUpperCase() ?? '?'}</div>
