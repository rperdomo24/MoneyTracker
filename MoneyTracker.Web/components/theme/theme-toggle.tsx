'use client'
import { Monitor, Moon, Sun } from 'lucide-react'
import { IconBtn } from '@/components/ui'
import { THEME_NAMES, useTheme, type Theme } from './use-theme'

const next: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' }
const icons = { light: Sun, dark: Moon, system: Monitor }

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme()
  const Icon = icons[theme]
  return (
    <IconBtn label={`Tema: ${THEME_NAMES[theme]}. Cambiar`} className={className} onClick={() => setTheme(next[theme])}>
      <Icon size={19} />
    </IconBtn>
  )
}
