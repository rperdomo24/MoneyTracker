'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from './client'

// The profile response has no OpenAPI schema yet, so it is typed by hand.
export type Profile = { displayName?: string | null; email?: string | null; twoFactorEnabled?: boolean; avatarDataUrl?: string | null; features?: Feature[]; canManageFeatures?: boolean; nearLimitPercent?: number }
export type Feature = 'sms_import' | 'email_import' | 'ai_analysis'

// Only decides what to draw. The API checks the grant again on every request.
export const useHasFeature = (feature: Feature) => !!useProfile().data?.features?.includes(feature)

export const useNearLimit = () => (useProfile().data?.nearLimitPercent ?? 80) / 100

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
