'use client'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Async, Btn, Card, Err, Field, Input, Seg, Switch, UserAvatar } from '@/components/ui'
import { useTheme } from '@/components/theme/use-theme'
import { api } from '@/lib/api/client'
import { send } from '@/lib/api/queries'
import { useProfile, type Profile } from '@/lib/api/use-profile'
import { removeAvatar, uploadAvatar } from '@/lib/avatar'
import { validatePassword, type PasswordErrors } from '@/lib/profile'

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

function NameCard({ profile }: { profile: Profile }) {
  const qc = useQueryClient()
  const [name, setName] = useState(profile.displayName ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  async function photo(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    setError('')
    try {
      await action()
      await qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success(done)
    } catch (e) {
      setError(message(e, 'No se pudo cambiar la foto.'))
    } finally {
      setBusy(false)
    }
  }
  async function save() {
    setBusy(true)
    setError('')
    try {
      await send(api.PUT('/api/v1/profile/display-name', { body: { displayName: name.trim() || null } }))
      await qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success('Nombre actualizado')
    } catch (e) {
      setError(message(e, 'No se pudo guardar el nombre.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="p-6 flex flex-col gap-5">
      <div className="flex items-center gap-3 flex-wrap">
        <UserAvatar name={profile.displayName || profile.email} src={profile.avatarDataUrl} size={56} />
        <h3 className="font-bold flex-1">Tu cuenta</h3>
        <div className="flex gap-2 w-full sm:w-auto">
        <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="Elegir foto" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void photo(() => uploadAvatar(f), 'Foto actualizada') }} />
        <Btn size="sm" disabled={busy} onClick={() => file.current?.click()}>{profile.avatarDataUrl ? 'Cambiar foto' : 'Subir foto'}</Btn>
        {profile.avatarDataUrl && <Btn size="sm" v="ghost" disabled={busy} onClick={() => void photo(removeAvatar, 'Foto quitada')}>Quitar</Btn>}
        </div>
      </div>
      <Field label="Correo"><Input aria-label="Correo" value={profile.email ?? ''} readOnly disabled /></Field>
      <Field label="Nombre"><Input aria-label="Nombre" value={name} maxLength={100} onChange={e => { setName(e.target.value); setError('') }} /></Field>
      <Err>{error}</Err>
      <div><Btn v="primary" disabled={busy || name.trim() === (profile.displayName ?? '')} onClick={() => void save()}>Guardar nombre</Btn></div>
    </Card>
  )
}

function SecurityCard({ profile }: { profile: Profile }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  async function toggle() {
    setBusy(true)
    try {
      await send(api.PUT('/api/v1/profile/two-factor', { body: { enabled: !profile.twoFactorEnabled } }))
      await qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success(profile.twoFactorEnabled ? 'Verificación en dos pasos desactivada' : 'Verificación en dos pasos activada')
    } catch (e) {
      toast.error(message(e, 'No se pudo cambiar la verificación.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="p-6 flex items-center justify-between gap-4">
      <div><h3 className="font-bold">Verificación en dos pasos</h3><p className="text-mute text-[14px]">Al iniciar sesión te pedimos un código que llega a tu correo.</p></div>
      <Switch checked={!!profile.twoFactorEnabled} onChange={() => void toggle()} label="Verificación en dos pasos" disabled={busy} />
    </Card>
  )
}

function PasswordCard() {
  const empty = { current: '', next: '', confirm: '' }
  const [f, setF] = useState(empty)
  const [errors, setErrors] = useState<PasswordErrors>({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<typeof f>) => { setF(s => ({ ...s, ...patch })); setErrors({}); setServerError('') }
  async function save() {
    const found = validatePassword(f.current, f.next, f.confirm)
    if (Object.keys(found).length) return setErrors(found)
    setBusy(true)
    try {
      await send(api.PUT('/api/v1/profile/password', { body: { currentPassword: f.current, newPassword: f.next } }))
      toast.success('Contraseña actualizada')
      setF(empty)
    } catch (e) {
      setServerError(message(e, 'No se pudo cambiar la contraseña.'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="p-6">
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); void save() }}>
        <h3 className="font-bold">Cambiar contraseña</h3>
        <Field label="Contraseña actual"><Input type="password" autoComplete="current-password" aria-label="Contraseña actual" value={f.current} onChange={e => set({ current: e.target.value })} invalid={!!errors.current} /><Err>{errors.current}</Err></Field>
        <Field label="Contraseña nueva"><Input type="password" autoComplete="new-password" aria-label="Contraseña nueva" value={f.next} onChange={e => set({ next: e.target.value })} invalid={!!errors.next} /><Err>{errors.next}</Err></Field>
        <Field label="Repite la contraseña nueva"><Input type="password" autoComplete="new-password" aria-label="Repite la contraseña nueva" value={f.confirm} onChange={e => set({ confirm: e.target.value })} invalid={!!errors.confirm} /><Err>{errors.confirm}</Err></Field>
        <Err>{serverError}</Err>
        <div><Btn v="primary" type="submit" disabled={busy}>Cambiar contraseña</Btn></div>
      </form>
    </Card>
  )
}

function NearLimitCard({ profile }: { profile: Profile }) {
  const qc = useQueryClient()
  async function change(value: string) {
    try {
      // Not in the generated schema yet, like the rest of the profile response.
      await send(api.PUT('/api/v1/profile/near-limit' as never, { body: { percent: Number(value) } } as never))
      await qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success('Aviso de presupuesto actualizado')
    } catch (e) {
      toast.error(message(e, 'No se pudo guardar.'))
    }
  }
  return (
    <Card className="p-6 flex flex-col gap-3">
      <div><h3 className="font-bold">Aviso de presupuesto</h3><p className="text-mute text-[14px]">Desde qué porcentaje gastado se marca “Cerca del límite”.</p></div>
      <Seg value={String(profile.nearLimitPercent ?? 80)} onChange={v => void change(v)} options={[['70', '70%'], ['80', '80%'], ['90', '90%']] as const} className="self-start" />
    </Card>
  )
}

function ThemeCard() {
  const [theme, setTheme] = useTheme()
  return (
    <Card className="p-6 flex flex-col gap-3">
      <h3 className="font-bold">Tema</h3>
      <Seg value={theme} onChange={setTheme} options={[['light', 'Claro'], ['dark', 'Oscuro'], ['system', 'Sistema']] as const} className="self-start" />
    </Card>
  )
}

// Two numbers on purpose: if they differ, one side has not been deployed.
function Versions() {
  const [api, setApi] = useState('…')
  useEffect(() => {
    fetch('/api/mt/api/v1/version').then(r => (r.ok ? r.json() : null)).then(v => setApi(v?.version ?? 'anterior'), () => setApi('—'))
  }, [])
  return <p className="text-mute text-[12px]">Web {process.env.NEXT_PUBLIC_APP_VERSION} · API {api}</p>
}

export function Perfil() {
  const query = useProfile()
  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <Async query={query}>{p => <><NameCard profile={p} /><SecurityCard profile={p} />{p.nearLimitPercent !== undefined && <NearLimitCard profile={p} />}</>}</Async>
      <PasswordCard />
      <ThemeCard />
      <Versions />
    </div>
  )
}
