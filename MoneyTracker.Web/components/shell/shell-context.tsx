'use client'
import { createContext, useContext } from 'react'

export type Shell = {
  pinned: boolean
  setPinned: (v: boolean) => void
  openAccounts: () => void
  openNotifications: () => void
  openSearch: () => void
}

export const ShellContext = createContext<Shell | null>(null)

export function useShell(): Shell {
  const s = useContext(ShellContext)
  if (!s) throw new Error('useShell must be used inside <AppShell>')
  return s
}
