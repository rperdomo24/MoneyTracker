import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Política de privacidad · MoneyTracker' }

// Public: Google's consent screen links here. Keep it true to what the code does when data handling changes.
const SECTIONS: readonly (readonly [string, readonly string[]])[] = [
  ['Qué es MoneyTracker', ['Una aplicación de finanzas personales, en beta y por invitación, para anotar tus cuentas, movimientos, presupuestos, metas y préstamos.']],
  ['Datos que guardamos', [
    'Tu cuenta: nombre, correo, contraseña (guardada cifrada de forma irreversible) y, si la subes, tu foto.',
    'Lo que registras: cuentas, movimientos, categorías, comercios, presupuestos, metas, préstamos, recordatorios y archivos adjuntos.',
    'Seguridad: registros de inicios de sesión y de errores, que pueden incluir dirección IP y navegador.',
  ]],
  ['Si conectas Gmail (opcional)', [
    'Pedimos permiso de solo lectura de tu correo y tu dirección de Gmail. La aplicación no puede enviar, modificar ni borrar correos.',
    'Solo buscamos los correos de los remitentes que tú configures en las reglas de importación (por ejemplo, tu banco). La primera búsqueda mira los últimos 7 días; las siguientes, desde la anterior.',
    'De cada correo que coincide guardamos remitente, asunto, fecha, texto y lo que se interpretó, para proponerte el movimiento. Tú decides si lo registras.',
    'La llave de acceso a Gmail se guarda cifrada.',
  ]],
  ['Inteligencia artificial', [
    'Para leer correos o mensajes de banco que importas, enviamos su texto a los servicios de IA de Google, sujetos a sus términos.',
    'Para los análisis de reportes enviamos totales, categorías, montos, fechas, comercios de los gastos y, en el mensual, nombres de tarjeta y reglas de beneficios. No enviamos títulos, notas, correos ni números de cuenta o tarjeta.',
    'Guardamos lo enviado y la respuesta para revisar y corregir las lecturas.',
  ]],
  ['Con quién se comparte', [
    'No vendemos tus datos ni los usamos para publicidad.',
    'Intervienen los proveedores necesarios para que la aplicación funcione: alojamiento (Cloudflare y el servidor donde está la base de datos), envío de correos de la cuenta y Google (Gmail e IA, si los usas).',
  ]],
  ['Cookies y tu dispositivo', ['Usamos cookies solo para mantener tu sesión. En tu navegador guardamos preferencias, como el tema. No hay rastreadores de publicidad.']],
  ['Tus opciones', [
    'Puedes desconectar Gmail en Configuración → Integraciones: retiramos el permiso en Google y borramos la llave de acceso. Puedes comprobarlo en myaccount.google.com/permissions.',
    'Lo que eliminas en la aplicación deja de mostrarse, pero se conserva marcado como eliminado. Para pedir el borrado definitivo de tus datos o de tu cuenta, escribe al correo de asistencia que Google muestra al autorizar la aplicación, o a quien te invitó.',
  ]],
  ['Cambios', ['Si cambia lo que hacemos con tus datos, actualizaremos esta página.']],
]

export default function Page() {
  return (
    <main className="max-w-2xl mx-auto px-5 py-10 flex flex-col gap-7">
      <header>
        <h1 className="text-[28px] font-extrabold tracking-tight">Política de privacidad</h1>
        <p className="text-mute text-[14px]">MoneyTracker · Actualizada el 28 de diciembre de 2026</p>
      </header>
      {SECTIONS.map(([title, paragraphs]) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="font-bold text-[17px]">{title}</h2>
          {paragraphs.map(p => <p key={p} className="text-[15px] leading-relaxed">{p}</p>)}
        </section>
      ))}
    </main>
  )
}
