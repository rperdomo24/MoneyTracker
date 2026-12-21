'use client'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useTheme } from '@/components/theme/use-theme'
import { Card, Seg, Sheet } from '@/components/ui'
import { MORE_KEYS, NAV } from '@/lib/nav'

export function MoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [theme, setTheme] = useTheme()
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Más">
      <Card className="p-4 mb-4 flex items-center justify-between">
        <span className="font-semibold">Tema</span>
        <Seg value={theme} onChange={setTheme} options={[['light', 'Claro'], ['dark', 'Oscuro'], ['system', 'Sistema']]} />
      </Card>
      <Card className="p-1.5">
        {NAV.filter(i => MORE_KEYS.includes(i.key)).map(i => (
          <Link key={i.key} href={i.href} onClick={() => onOpenChange(false)} className="w-full flex items-center gap-3 h-12 px-3 rounded-2xl font-semibold hover:bg-soft">
            <i.icon size={19} className="text-mute" />{i.label}<ChevronRight size={17} className="ml-auto text-mute" />
          </Link>
        ))}
      </Card>
    </Sheet>
  )
}
