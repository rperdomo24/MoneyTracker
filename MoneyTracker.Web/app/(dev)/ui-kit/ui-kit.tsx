'use client'
import { Bell } from 'lucide-react'
import { useState } from 'react'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { Amount, Avatar, Bar, Btn, Card, Chips, Confirm, Err, Field, IconBtn, Input, MoneyIn, PctIn, Pill, Ring, Section, Seg, Select, Sheet, Switch } from '@/components/ui'
import { parseMoney } from '@/lib/money'

export function UiKit() {
  const [seg, setSeg] = useState<'a' | 'b'>('a')
  const [chip, setChip] = useState('x')
  const [on, setOn] = useState(true)
  const [money, setMoney] = useState('9.9')
  const [pct, setPct] = useState('5')
  const [sheet, setSheet] = useState(false)
  const [confirm, setConfirm] = useState(false)
  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6 space-y-8">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold tracking-tight">UI kit</h1><ThemeToggle /></div>
      <Section title="Botones">
        <div className="flex flex-wrap gap-2">
          <Btn v="primary">Primary</Btn><Btn v="lime">Lime</Btn><Btn>Soft</Btn><Btn v="ghost">Ghost</Btn><Btn v="danger">Danger</Btn><Btn size="sm">Small</Btn>
          <IconBtn label="Notificaciones"><Bell size={20} /></IconBtn>
        </div>
      </Section>
      <Section title="Importes y etiquetas">
        <Card className="p-4 flex flex-wrap items-center gap-4">
          <Amount value={1234.5} type="income" /><Amount value={42} type="expense" /><Amount value={100} type="transfer" /><Amount value={5} type="adjustment" />
          <Pill>Soft</Pill><Pill tone="pos">Pos</Pill><Pill tone="neg">Neg</Pill><Pill tone="warn">Warn</Pill><Pill tone="brand">Brand</Pill>
          <Avatar name="Banco" /><Avatar name="Efectivo" size={32} />
        </Card>
      </Section>
      <Section title="Progreso">
        <Card className="p-4 flex items-center gap-6">
          <div className="flex-1 space-y-3"><Bar value={0.4} label="40 %" /><Bar value={0.8} tone="warn" marker={0.6} /><Bar value={1} tone="neg" /></div>
          <Ring value={0.65} label="65 %" sub="usado" />
        </Card>
      </Section>
      <Section title="Selectores">
        <div className="space-y-4">
          <Seg value={seg} onChange={setSeg} options={[['a', 'Gastos'], ['b', 'Ingresos']]} />
          <Chips value={chip} onChange={setChip} items={[['x', 'Cuenta A', '$10.00'], ['y', 'Cuenta B', '$20.00']]} />
          <div className="flex items-center gap-3"><Switch checked={on} onChange={() => setOn(!on)} label="Activo" /><span>Activo</span></div>
        </div>
      </Section>
      <Section title="Formulario">
        <div className="space-y-4">
          <Field label="Monto"><MoneyIn value={money} onChange={setMoney} /></Field>
          <p className="num text-mute text-[13px]">parseMoney → {String(parseMoney(money))}</p>
          <Field label="Porcentaje"><PctIn value={pct} onChange={setPct} /></Field>
          <Field label="Nombre"><Input placeholder="Nombre" invalid /></Field>
          <Err>Campo requerido</Err>
          <Field label="Categoría"><Select defaultValue=""><option value="">Elige una categoría</option><option>Hogar</option></Select></Field>
        </div>
      </Section>
      <Section title="Diálogos">
        <div className="flex gap-2"><Btn onClick={() => setSheet(true)}>Abrir hoja</Btn><Btn onClick={() => setConfirm(true)}>Confirmar</Btn></div>
      </Section>
      <Sheet open={sheet} onOpenChange={setSheet} title="Hoja de ejemplo" footer={<Btn v="primary" onClick={() => setSheet(false)}>Guardar</Btn>}>
        <p className="text-mute">Contenido de la hoja.</p>
      </Sheet>
      <Confirm open={confirm} onOpenChange={setConfirm} title="¿Descartar cambios?" body="Perderás lo que escribiste." ok="Descartar" danger onOk={() => {}} />
    </main>
  )
}
