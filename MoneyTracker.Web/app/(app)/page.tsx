'use client'
import { useQuery } from '@tanstack/react-query'
import { Btn, Card } from '@/components/ui'
import { api } from '@/lib/api/client'
import { signOut } from '@/lib/api/auth-client'

// The profile response has no OpenAPI schema yet (see lib/api/schema.d.ts), so it is typed by hand.
type Profile = { displayName?: string | null; email?: string | null }

// Placeholder: proves the session + proxy round trip. Real Inicio arrives in phase 5.
export default function Home() {
  const { data, error, isPending } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const { response } = await api.GET('/api/v1/profile', { parseAs: 'stream' })
      if (!response.ok) throw new Error(String(response.status))
      return (await response.json()) as Profile
    },
  })
  return (
    <main className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">MoneyTracker</h1>
      <Card className="p-5">
        {isPending ? 'Cargando…' : error ? <span className="text-neg font-semibold">No se pudo cargar tu perfil.</span> : (
          <div><div className="font-bold">{data?.displayName}</div><div className="text-mute">{data?.email}</div></div>
        )}
      </Card>
      <Btn onClick={() => void signOut()}>Cerrar sesión</Btn>
    </main>
  )
}
