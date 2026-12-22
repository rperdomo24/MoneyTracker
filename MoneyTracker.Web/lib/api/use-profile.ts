'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'

// The profile response has no OpenAPI schema yet, so it is typed by hand.
export type Profile = { displayName?: string | null; email?: string | null; twoFactorEnabled?: boolean; avatarDataUrl?: string | null }

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { response } = await api.GET('/api/v1/profile', { parseAs: 'stream' })
      if (!response.ok) throw new Error(String(response.status))
      return (await response.json()) as Profile
    },
  })
}
