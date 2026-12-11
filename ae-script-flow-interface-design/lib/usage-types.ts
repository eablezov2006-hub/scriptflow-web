// Temporarily increased from 5 to 1000 to disable free-tier limits while keeping the logic intact.
export const FREE_GENERATION_LIMIT = 1000

// Temporarily hidden from the UI so the tries counter doesn't distract users.
export const SHOW_USAGE_COUNTER = false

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
