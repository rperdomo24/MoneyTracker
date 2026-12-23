'use client'
import { Eye, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuickActions } from '@/components/shell/quick-actions'
import { useTxForm } from '@/components/tx/tx-form-context'
import { useAccounts } from '@/lib/api/queries'
import { useDashboardSummary } from '@/lib/api/dashboard'
import { money } from '@/lib/money'
import { Async } from '@/components/ui'

const HERO_ACTIONS = ['gasto', 'ingreso', 'transferir', 'sms']
const mask = (hide: boolean, v: string) => (hide ? '••••' : v)

export function Hero({ hide, setHide }: { hide: boolean; setHide: (v: boolean) => void }) {
  const router = useRouter()
  const { openNew, openSms } = useTxForm()
  const summary = useDashboardSummary()
  const actions = useQuickActions()
  const accounts = useAccounts()
  const counted = accounts.data?.filter(a => a.includeInNetWorth).length
  return (
    <section className="relative overflow-hidden rounded-4xl bg-brand text-white p-6 sm:p-8">
      {/* decorative bars, as in the design */}
      <svg className="hidden md:block absolute right-0 top-0 h-full opacity-[.18] pointer-events-none" viewBox="0 0 300 260" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x={120 + (i % 2) * 30} y={30 + i * 34} width={[150, 90, 170, 60, 130, 100][i]} height="12" rx="6" fill="rgb(125 211 252)" />)}
      </svg>
      <div className="flex items-center gap-2 text-white/75 text-[14px] font-semibold">
        Balance global
        <button type="button" onClick={() => setHide(!hide)} aria-label={hide ? 'Mostrar montos' : 'Ocultar montos'} className="p-1 rounded-full hover:bg-white/10">{hide ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
      <Async query={summary} className="!bg-transparent !shadow-none text-white">
        {s => (
          <>
            <div className="num text-[42px] sm:text-[56px] font-extrabold tracking-tight leading-tight mt-1">{mask(hide, money(s.netWorth))}</div>
            {counted != null && <Link href="/cuentas" className="inline-block mt-1 text-[14px] font-semibold text-lime hover:underline underline-offset-4">{counted} de {accounts.data?.length} cuentas incluidas</Link>}
            <div className="flex gap-8 mt-5 text-[14px]">
              <div><div className="text-white/65">Tengo</div><div className="num font-bold text-[18px]">{mask(hide, money(s.totalAssets))}</div></div>
              <div><div className="text-white/65">Debo</div><div className="num font-bold text-[18px]">{mask(hide, money(-Math.abs(s.totalLiabilities)))}</div></div>
            </div>
          </>
        )}
      </Async>
      <div className="grid grid-cols-4 gap-2 sm:flex sm:gap-3 mt-7">
        {actions.filter(a => HERO_ACTIONS.includes(a.key)).map(a => (
          <button key={a.key} type="button" onClick={() => a.run({ go: router.push, openForm: openNew, openSms })} className="flex flex-col sm:flex-row items-center gap-2 sm:h-11 sm:px-4 sm:rounded-2xl sm:bg-white/10 sm:hover:bg-white/15 text-[12px] sm:text-[14px] font-semibold">
            <span className="grid place-items-center w-12 h-12 sm:w-auto sm:h-auto rounded-full bg-white/12 sm:bg-transparent"><a.icon size={20} /></span>{a.label}
          </button>
        ))}
      </div>
    </section>
  )
}
