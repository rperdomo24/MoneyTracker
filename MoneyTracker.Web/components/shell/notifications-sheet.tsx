'use client'
import { Bell } from 'lucide-react'
import { Sheet } from '@/components/ui'

// Alerts (/notifications) are wired up with Inicio; until then there is nothing to list.
export function NotificationsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Notificaciones">
      <div className="text-center text-mute py-16"><Bell className="mx-auto mb-3" />Todo al día</div>
    </Sheet>
  )
}
