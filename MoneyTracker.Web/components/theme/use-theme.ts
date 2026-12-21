'use client'
import { useEffect } from 'react'
import { useLocalPref } from '@/lib/hooks/local-pref'

export type Theme = 'light' | 'dark' | 'system'
export const THEME_NAMES: Record<Theme, string> = { light: 'claro', dark: 'oscuro', system: 'del sistema' }

// Same key the pre-paint script in app/layout.tsx reads.
export function useTheme(): [Theme, (t: Theme) => void] {
  const [raw, set] = useLocalPref('mt:theme', 'system')
  const theme: Theme = raw === 'light' || raw === 'dark' ? raw : 'system'
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.dataset.theme = theme
  }, [theme])
  return [theme, set as (t: Theme) => void]
}
