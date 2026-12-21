import createClient from 'openapi-fetch'
import type { paths } from './schema'
import { signOut } from './auth-client'

// Same-origin: Next's /api/mt proxy adds the Bearer and refreshes the session. Paths already include /api/v1.
export const api = createClient<paths>({ baseUrl: '/api/mt' })

let leaving = false
api.use({
  onResponse({ response }) {
    // The proxy only answers 401 after a refresh attempt failed, so the session is really gone.
    if (response.status === 401 && typeof window !== 'undefined' && !leaving) {
      leaving = true
      void signOut()
    }
    return undefined
  },
})
