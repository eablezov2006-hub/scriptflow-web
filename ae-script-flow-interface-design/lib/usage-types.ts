export const FREE_GENERATION_LIMIT = 5

export type UsageTier = 'free' | 'pro'

export type LimitState = 'ok' | 'free_limit_reached'

export type UsageStatus = {
  tier: UsageTier
  isPro: boolean
  remaining: number | null
  limit: number
  used: number
  limitState: LimitState
}

export const DEFAULT_USAGE: UsageStatus = {
  tier: 'free',
  isPro: false,
  remaining: FREE_GENERATION_LIMIT,
  limit: FREE_GENERATION_LIMIT,
  used: 0,
  limitState: 'ok',
}
