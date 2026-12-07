'use client'

import { useUsageAuth } from '@/components/usage-auth-provider'
import { GUEST_FREE_LIMIT, TOTAL_FREE_LIMIT } from '@/lib/usage-types'

export const FREE_GENERATION_LIMIT = TOTAL_FREE_LIMIT
export { GUEST_FREE_LIMIT, TOTAL_FREE_LIMIT }

export function useFreeGenerations() {
  const {
    usage,
    isLoadingUsage,
    refreshUsage,
    applyUsage,
    openAuthModal,
    signOut,
    redeemCode,
  } = useUsageAuth()

  return {
    usage,
    tier: usage.tier,
    isLoading: isLoadingUsage,
    isAuthenticated: usage.isAuthenticated,
    isPro: usage.isPro,
    user: usage.user,
    remaining: usage.remaining ?? Number.POSITIVE_INFINITY,
    displayLimit: usage.displayLimit,
    totalUsed: usage.totalUsed,
    totalLimit: usage.totalLimit,
    guestUsed: usage.guestUsed,
    guestLimit: usage.guestLimit,
    limitState: usage.limitState,
    refresh: refreshUsage,
    applyUsage,
    openAuthModal,
    signOut,
    redeemCode,
  }
}
