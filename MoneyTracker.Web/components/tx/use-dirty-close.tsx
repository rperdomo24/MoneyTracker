'use client'
import { useState, type ReactNode } from 'react'
import { Confirm } from '@/components/ui'

// Closing with unsaved changes asks first. Returns [request, dialog]: call request() instead of closing.
export function useDirtyClose(dirty: boolean, close: () => void): [() => void, ReactNode] {
  const [asking, setAsking] = useState(false)
  const request = () => (dirty ? setAsking(true) : close())
  const dialog = <Confirm open={asking} onOpenChange={setAsking} title="¿Descartar los cambios?" body="Lo que escribiste no se guardará." ok="Descartar" danger onOk={close} />
  return [request, dialog]
}
