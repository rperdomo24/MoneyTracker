import { NextResponse, type NextRequest } from 'next/server'

// Route guard: pages need a session cookie; the auth/public pages do not. Real validation happens in the API.
const PUBLIC = ['/login', '/register', '/forgot-password', '/reset-password', '/confirm-email', '/invite', '/integrations/gmail/callback', '/privacidad', '/ui-kit']

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  if (PUBLIC.some(p => pathname === p || pathname.startsWith(p + '/'))) return NextResponse.next()
  if (req.cookies.has('mt_rt')) return NextResponse.next()
  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + search)}`
  return NextResponse.redirect(url)
}

// Everything except API routes, Next internals and the files in public/ (add new public folders here).
export const config = { matcher: ['/((?!api/|_next/|branding/|favicon\\.ico$).*)'] }
