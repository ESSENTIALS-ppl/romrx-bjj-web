import type { Profile, SportEntitlement } from '../hooks/useProfile'
import { hasSportAccess } from './access'

export type ResultsAccess = 'dashboard' | 'active-base' | 'checkout' | 'unknown'

export function resultsAccess(
  profile: Pick<Profile, 'subscription_status' | 'base_status'> | null | undefined,
  entitlements: SportEntitlement[] | undefined,
): ResultsAccess {
  if (!profile) return 'unknown'
  if (hasSportAccess(profile as Profile, entitlements, 'bjj')) return 'dashboard'
  if (profile.base_status === 'active') return 'active-base'
  return 'checkout'
}
