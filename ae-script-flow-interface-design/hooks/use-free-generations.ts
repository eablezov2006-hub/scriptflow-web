'use client'

import { useUsage } from '@/components/usage-provider'
import { FREE_GENERATION_LIMIT } from '@/lib/usage-types'

export { FREE_GENERATION_LIMIT }

export function useFreeGenerations() {
  const { usage, isLoadingUsage, refreshUsage, applyUsage, redeemCode } = useUsage()

  return {
    usage,
    tier: usage.tier,
    isLoading: isLoadingUsage,
    isPro: usage.isPro,
    remaining: usage.remaining ?? Number.POSITIVE_INFINITY,
    limit: usage.limit,
    used: usage.used,
    limitState: usage.limitState,
    refresh: refreshUsage,
    applyUsage,
    redeemCode,
  }
}
