export const GUEST_FREE_LIMIT = 2
export const TOTAL_FREE_LIMIT = 5

export type UsageTier = 'guest' | 'free_user' | 'pro'

export type LimitState = 'ok' | 'guest_limit_reached' | 'free_limit_reached'

export type UsageStatus = {
  tier: UsageTier
  isAuthenticated: boolean
  isPro: boolean
  user: {
    id: string
    email: string | null
  } | null
  remaining: number | null
  displayLimit: number
  totalUsed: number
  totalLimit: number
  guestUsed: number
  guestLimit: number
  limitState: LimitState
  authConfigured: boolean
}

export const DEFAULT_GUEST_USAGE: UsageStatus = {
  tier: 'guest',
  isAuthenticated: false,
  isPro: false,
  user: null,
  remaining: GUEST_FREE_LIMIT,
  displayLimit: GUEST_FREE_LIMIT,
  totalUsed: 0,
  totalLimit: TOTAL_FREE_LIMIT,
  guestUsed: 0,
  guestLimit: GUEST_FREE_LIMIT,
  limitState: 'ok',
  authConfigured: false,
}
