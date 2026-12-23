'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Async, Card, Pill, Switch } from '@/components/ui'
import { api } from '@/lib/api/client'
import { send, unwrapAs } from '@/lib/api/queries'
import type { Feature } from '@/lib/api/use-profile'

type UserFeatures = { userId: string; email: string; role: 'Admin' | 'Basic'; features: Feature[] }
const FEATURES: readonly (readonly [Feature, string])[] = [['sms_import', 'Pegar SMS'], ['email_import', 'Importar desde Gmail'], ['ai_analysis', 'Análisis con IA']]

export function Funciones() {
  const qc = useQueryClient()
  const users = useQuery({ queryKey: ['features', 'users'], queryFn: () => unwrapAs<UserFeatures[]>(api.GET('/api/v1/features/users')), retry: false })
  const toggle = useMutation({
    mutationFn: (v: { userId: string; feature: Feature; enabled: boolean }) =>
      send(api.PUT('/api/v1/features/users/{userId}', { params: { path: { userId: v.userId } }, body: { feature: v.feature, enabled: v.enabled } })),
    onError: e => toast.error(e instanceof Error ? e.message : 'No se pudo cambiar la función.'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['features', 'users'] }),
  })
  return (
    <Card className="p-6 flex flex-col gap-4 max-w-2xl">
      <div><h3 className="font-bold">Funciones por persona</h3><p className="text-mute text-[14px]">Enciende lo que cada quien puede usar. El cambio aplica de inmediato.</p></div>
      <Async query={users}>{list => (
        <ul className="flex flex-col divide-y divide-soft">
          {list.map(u => (
            <li key={u.userId} className="py-3 flex flex-col gap-3">
              <div className="flex items-center gap-2"><p className="font-semibold text-[14px] break-all">{u.email}</p><Pill>{u.role}</Pill></div>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {FEATURES.map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 text-[14px]">
                    <Switch label={label} checked={u.features.includes(key)} disabled={u.role === 'Admin' || toggle.isPending}
                      onChange={() => toggle.mutate({ userId: u.userId, feature: key, enabled: !u.features.includes(key) })} />
                    {label}
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}</Async>
    </Card>
  )
}
