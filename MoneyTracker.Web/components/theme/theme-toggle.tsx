'use client'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { IconBtn } from '@/components/ui'

type Theme = 'light' | 'dark' | 'system'
const KEY = 'mt:theme'
const next: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' }
const icons = { light: Sun, dark: Moon, system: Monitor }
const names: Record<Theme, string> = { light: 'claro', dark: 'oscuro', system: 'del sistema' }

function apply(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.dataset.theme = theme
  try { localStorage.setItem(KEY, theme) } catch { /* private mode: theme just won't persist */ }
}

export function ThemeToggle({ className }: { className?: string }) {
  // Starts as 'system' on server and first client render; the effect syncs the stored value (avoids hydration mismatch).
  const [theme, setTheme] = useState<Theme>('system')
  useEffect(() => {
    const t = localStorage.getItem(KEY)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (t === 'light' || t === 'dark') setTheme(t)
  }, [])
  const Icon = icons[theme]
  return (
    <IconBtn label={`Tema: ${names[theme]}. Cambiar`} className={className} onClick={() => { const n = next[theme]; setTheme(n); apply(n) }}>
      <Icon size={19} />
    </IconBtn>
  )
}
