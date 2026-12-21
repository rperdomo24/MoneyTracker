export const GENERIC_ERROR = 'Algo salió mal. Inténtalo de nuevo.'

// Errors from the API are ProblemDetails whose `detail` is already user-facing Spanish; show it as is.
export async function problemMessage(res: Response): Promise<string> {
  if (res.status === 429) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
  try {
    const body = (await res.json()) as { detail?: unknown }
    if (typeof body.detail === 'string' && body.detail) return body.detail
  } catch { /* not JSON */ }
  return GENERIC_ERROR
}

// Success messages travel URL-encoded in X-Operation-Message.
export function operationMessage(res: Response): string | undefined {
  const raw = res.headers.get('x-operation-message')
  if (!raw) return undefined
  try { return decodeURIComponent(raw) } catch { return raw }
}

// Only same-site relative paths are valid post-login targets (blocks open redirects like //evil.com).
export const safeNext = (next: string | null): string => (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/')
