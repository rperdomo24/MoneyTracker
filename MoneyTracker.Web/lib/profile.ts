// Same rules as the API (Identity): 10+ characters with a digit, a lowercase and an uppercase letter.
export type PasswordErrors = Partial<Record<'current' | 'next' | 'confirm', string>>

export function validatePassword(current: string, next: string, confirm: string): PasswordErrors {
  const e: PasswordErrors = {}
  if (!current) e.current = 'Escribe tu contraseña actual'
  if (next.length < 10) e.next = 'Usa al menos 10 caracteres'
  else if (!/\d/.test(next) || !/[a-z]/.test(next) || !/[A-Z]/.test(next)) e.next = 'Incluye una mayúscula, una minúscula y un número'
  else if (next === current) e.next = 'Elige una contraseña distinta de la actual'
  if (next !== confirm) e.confirm = 'Las contraseñas no coinciden'
  return e
}
