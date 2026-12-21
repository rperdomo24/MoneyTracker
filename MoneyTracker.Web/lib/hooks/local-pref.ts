'use client'
import { useSyncExternalStore } from 'react'

// A localStorage-backed preference readable during render without hydration mismatches:
// the server (and first client render) use `fallback`, then the stored value takes over.
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  window.addEventListener('storage', cb)
  return () => { listeners.delete(cb); window.removeEventListener('storage', cb) }
}

export function useLocalPref(key: string, fallback: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(key) ?? fallback } catch { return fallback } },
    () => fallback,
  )
  const set = (v: string) => {
    try { localStorage.setItem(key, v) } catch { /* private mode: preference just won't persist */ }
    listeners.forEach(l => l())
  }
  return [value, set]
}
