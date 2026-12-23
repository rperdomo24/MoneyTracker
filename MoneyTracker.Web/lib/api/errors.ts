export const OFFLINE_ERROR = 'No pudimos conectar. Revisa tu internet e inténtalo de nuevo.'
export const GENERIC_ERROR = 'Algo salió mal. Inténtalo de nuevo.'

// The API answers in English. Known messages are translated here; anything else is shown as it comes.
const ES: Record<string, string> = {
  'Invalid email or password.': 'Correo o contraseña incorrectos.',
  'Invalid verification code.': 'Código de verificación incorrecto.',
  'Too many codes requested. Try again tomorrow.': 'Pediste demasiados códigos. Inténtalo mañana.',
  'Too many requests. Try again in a minute.': 'Demasiadas solicitudes. Espera un minuto.',
  'This email already accepted an invitation.': 'Ese correo ya aceptó una invitación.',
  'You are not allowed to send invitations.': 'No tienes permiso para enviar invitaciones.',
  'This feature is not enabled for your account.': 'Esta función no está activada en tu cuenta.',
  'You are not allowed to manage features.': 'No tienes permiso para administrar funciones.',
  'The file is not a supported image.': 'El archivo no es una imagen compatible.',
  'The image is too large (200 KB at most).': 'La imagen es demasiado grande (máximo 200 KB).',
  'The text is too long (10,000 characters at most).': 'El texto es demasiado largo (máximo 10.000 caracteres).',
  'Access denied.': 'Acceso denegado.',
  'Verification code expired.': 'El código de verificación venció. Pide uno nuevo.',
  'No verification code request was found.': 'No hay una solicitud de código. Inicia sesión de nuevo.',
  'Password confirmation does not match.': 'Las contraseñas no coinciden.',
  'Public registration is currently disabled.': 'El registro público está desactivado. Necesitas una invitación.',
  'This email already has an account. Please sign in.': 'Este correo ya tiene cuenta. Inicia sesión.',
  'This invitation email already has an account. Please sign in.': 'Este correo ya tiene cuenta. Inicia sesión.',
  'This invitation is invalid or expired.': 'La invitación no es válida o venció.',
  'Registration failed. Please try again.': 'No se pudo completar el registro. Inténtalo de nuevo.',
  'Unable to send email with current SMTP settings.': 'No se pudo enviar el correo. Revisa la configuración de correo del servidor.',
  'Failed to send verification email.': 'No se pudo enviar el correo de verificación.',
  'Incorrect password.': 'La contraseña actual es incorrecta.',
  'A merchant with this name already exists.': 'Ya existe un comercio con ese nombre.',
  'At least one condition is required.': 'Agrega al menos una condición.',
  'At least one action is required.': 'Agrega al menos una acción.',
  'Unauthorized.': 'Tu sesión venció. Inicia sesión de nuevo.',
  'User not found.': 'Usuario no encontrado.',
  'Name is required.': 'Escribe un nombre.',
  'Amount cannot be zero.': 'El monto no puede ser cero.',
  'Amount must be greater than zero.': 'El monto debe ser mayor que cero.',
  'The requested record was not found.': 'No se encontró el registro. Puede que ya se haya eliminado.',
  'A record with the same name already exists.': 'Ya existe un registro con ese nombre.',
  'An unexpected error occurred. Please try again later.': 'Ocurrió un error inesperado. Inténtalo más tarde.',
  'Please fill out the form correctly.': 'Revisa los datos del formulario.',
  'An error occurred while updating the record.': 'No se pudo actualizar el registro.',
  'Cannot transfer to the same account': 'Elige cuentas distintas para la transferencia.',
  'Source account not found': 'No se encontró la cuenta de origen.',
  'Destination account not found': 'No se encontró la cuenta de destino.',
  'Account is required.': 'Elige una cuenta.',
  'Category is required.': 'Elige una categoría.',
  'Start date is required.': 'Elige la fecha de inicio.',
  'End date must be after start date.': 'La fecha final debe ser posterior a la inicial.',
  'Total installments must be greater than zero.': 'Las cuotas deben ser más de cero.',
  'Target amount must be greater than zero.': 'La meta debe ser mayor que cero.',
  'Contribution amount must be greater than zero.': 'El aporte debe ser mayor que cero.',
  'Payment amount must be greater than zero.': 'El pago debe ser mayor que cero.',
  'Contact name is required.': 'Escribe el nombre del contacto.',
  'Interest rate cannot be negative.': 'El interés no puede ser negativo.',
  'Only active loans can be forgiven.': 'Solo se pueden condonar préstamos activos.',
  'Loan is already active.': 'El préstamo ya está activo.',
  'File type not allowed. Use images or PDF.': 'Tipo de archivo no permitido. Usa imágenes o PDF.',
  'File exceeds maximum size of 10 MB': 'El archivo supera el máximo de 10 MB.',
  'This category has active budgets. Remove or reassign them before deleting it.': 'Esta categoría tiene presupuestos activos. Quítalos o reasígnalos antes de eliminarla.',
  'This category has subcategories. Move or delete them before deleting it.': 'Esta categoría tiene subcategorías. Muévelas o elimínalas antes.',
  'System categories cannot be deleted.': 'Las categorías del sistema no se pueden eliminar.',
  'Cannot create a budget directly on a category that has subcategories. Budget the subcategories individually instead.': 'No se puede crear un presupuesto en una categoría con subcategorías. Presupuesta cada subcategoría.',
}
export const translate = (m: string): string => ES[m] ?? m

// ProblemDetails `detail` is the API's message (English); translate the known ones.
export async function problemMessage(res: Response): Promise<string> {
  if (res.status === 429) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
  try {
    const body = (await res.json()) as { detail?: unknown }
    if (typeof body.detail === 'string' && body.detail) return translate(body.detail)
  } catch { /* not JSON */ }
  return GENERIC_ERROR
}

// Success messages travel URL-encoded in X-Operation-Message.
export function operationMessage(res: Response): string | undefined {
  const raw = res.headers.get('x-operation-message')
  if (!raw) return undefined
  try { return translate(decodeURIComponent(raw)) } catch { return translate(raw) }
}

// Only same-site relative paths are valid post-login targets (blocks open redirects like //evil.com).
// Browsers drop tab/newline and read \ as /, and dot segments can collapse into a leading //.
export function safeNext(next: string | null): string {
  if (!next?.startsWith('/') || next.startsWith('//') || /[\\\t\r\n]/.test(next)) return '/'
  return new URL(next, 'http://x').pathname.startsWith('//') ? '/' : next
}
