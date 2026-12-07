import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
  isSupabaseServerConfigured,
} from '@/lib/supabase/server'
import {
  GUEST_FREE_LIMIT,
  TOTAL_FREE_LIMIT,
  type UsageStatus,
} from '@/lib/usage-types'

export { GUEST_FREE_LIMIT, TOTAL_FREE_LIMIT }
export type { UsageStatus }

export function getDailyGlobalCap(): number {
  const raw = Number(process.env.DAILY_FREE_GENERATION_CAP ?? '300')
  if (!Number.isFinite(raw) || raw < 0) return 300
  return Math.floor(raw)
}

export function getRateLimitPerMinute(): number {
  const raw = Number(process.env.RATE_LIMIT_PER_MINUTE ?? '5')
  if (!Number.isFinite(raw) || raw <= 0) return 5
  return Math.floor(raw)
}

export type RateLimitResult = {
  allowed: boolean
  currentCount: number
  limit: number
  retryAfterSeconds: number
}

export type ConsumeGenerationResult =
  | { ok: true; status: UsageStatus }
  | {
      ok: false
      code: 'GUEST_LIMIT_REACHED' | 'FREE_LIMIT_REACHED' | 'DAILY_CAP_REACHED'
      httpStatus: number
      message: string
      status: UsageStatus
    }

// ============================================================================
// Local-development in-memory fallback (used ONLY when Supabase admin env vars
// are not yet configured, so local testing works before DB setup).
// ============================================================================
type MemoryUserProfile = {
  email: string | null
  freeGenerationsUsed: number
  initialGuestUsed: number
  isPro: boolean
  proSource: string | null
}

type MemoryRateBucket = {
  count: number
  expiresAtMs: number
}

type MemoryStore = {
  guestUsage: Map<string, number>
  userProfiles: Map<string, MemoryUserProfile>
  dailyUsage: Map<string, number>
  rateBuckets: Map<string, MemoryRateBucket>
  warnedFallback: boolean
}

const globalForStore = globalThis as unknown as { __sfMemoryStore?: MemoryStore }

function getMemoryStore(): MemoryStore {
  if (!globalForStore.__sfMemoryStore) {
    globalForStore.__sfMemoryStore = {
      guestUsage: new Map(),
      userProfiles: new Map(),
      dailyUsage: new Map(),
      rateBuckets: new Map(),
      warnedFallback: false,
    }
  }
  const store = globalForStore.__sfMemoryStore
  if (!store.warnedFallback) {
    store.warnedFallback = true
    console.warn(
      '[AE ScriptFlow] SUPABASE_SERVICE_ROLE_KEY is not set; using in-memory usage fallback. Configure Supabase env vars and run supabase/schema.sql for persistent production tracking.',
    )
  }
  return store
}

function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10)
}

function buildGuestStatus(guestUsed: number, isProCookie: boolean): UsageStatus {
  const authConfigured = isSupabaseServerConfigured()
  const clampedGuest = Math.min(Math.max(guestUsed, 0), GUEST_FREE_LIMIT)

  if (isProCookie) {
    return {
      tier: 'pro',
      isAuthenticated: false,
      isPro: true,
      user: null,
      remaining: null,
      displayLimit: TOTAL_FREE_LIMIT,
      totalUsed: clampedGuest,
      totalLimit: TOTAL_FREE_LIMIT,
      guestUsed: clampedGuest,
      guestLimit: GUEST_FREE_LIMIT,
      limitState: 'ok',
      authConfigured,
    }
  }

  const remaining = Math.max(0, GUEST_FREE_LIMIT - clampedGuest)
  return {
    tier: 'guest',
    isAuthenticated: false,
    isPro: false,
    user: null,
    remaining,
    displayLimit: GUEST_FREE_LIMIT,
    totalUsed: clampedGuest,
    totalLimit: TOTAL_FREE_LIMIT,
    guestUsed: clampedGuest,
    guestLimit: GUEST_FREE_LIMIT,
    limitState: remaining <= 0 ? 'guest_limit_reached' : 'ok',
    authConfigured,
  }
}

function buildUserStatus(params: {
  userId: string
  email: string | null
  freeGenerationsUsed: number
  initialGuestUsed: number
  isPro: boolean
  guestUsed: number
}): UsageStatus {
  const authConfigured = isSupabaseServerConfigured()
  const clampedUsed = Math.min(Math.max(params.freeGenerationsUsed, 0), TOTAL_FREE_LIMIT)
  const clampedInitialGuest = Math.min(Math.max(params.initialGuestUsed, 0), GUEST_FREE_LIMIT)
  const clampedGuest = Math.min(Math.max(params.guestUsed, 0), GUEST_FREE_LIMIT)

  if (params.isPro) {
    return {
      tier: 'pro',
      isAuthenticated: true,
      isPro: true,
      user: { id: params.userId, email: params.email },
      remaining: null,
      displayLimit: TOTAL_FREE_LIMIT,
      totalUsed: clampedUsed,
      totalLimit: TOTAL_FREE_LIMIT,
      guestUsed: clampedGuest,
      guestLimit: GUEST_FREE_LIMIT,
      limitState: 'ok',
      authConfigured,
    }
  }

  const remaining = Math.max(0, TOTAL_FREE_LIMIT - clampedUsed)
  // If user used 2 guest tries before signing in, displayLimit = 3 (shows "3/3 free tries left").
  // If user signed in with 0 guest tries, displayLimit = 5 (shows "5/5 free tries left").
  const displayLimit = Math.max(1, TOTAL_FREE_LIMIT - clampedInitialGuest)

  return {
    tier: 'free_user',
    isAuthenticated: true,
    isPro: false,
    user: { id: params.userId, email: params.email },
    remaining,
    displayLimit,
    totalUsed: clampedUsed,
    totalLimit: TOTAL_FREE_LIMIT,
    guestUsed: clampedGuest,
    guestLimit: GUEST_FREE_LIMIT,
    limitState: remaining <= 0 ? 'free_limit_reached' : 'ok',
    authConfigured,
  }
}

export async function checkRateLimit(
  ipHash: string,
  scope: string = 'generate',
  customLimit?: number,
): Promise<RateLimitResult> {
  const limit = customLimit ?? getRateLimitPerMinute()
  const windowSeconds = 60
  const minuteBucket = Math.floor(Date.now() / (windowSeconds * 1000))
  const secondsIntoMinute = Math.floor((Date.now() / 1000) % windowSeconds)
  const retryAfterSeconds = Math.max(1, windowSeconds - secondsIntoMinute)
  const bucketKey = `${scope}:${ipHash}:${minuteBucket}`

  const admin = createSupabaseAdminClient()
  if (admin && isSupabaseAdminConfigured()) {
    const { data, error } = await admin.rpc('sf_check_rate_limit', {
      p_bucket_key: bucketKey,
      p_max_requests: limit,
      p_window_seconds: windowSeconds,
    })

    if (error) {
      console.error('[AE ScriptFlow] sf_check_rate_limit failed:', error.message)
      throw new Error(
        'Database rate-limit RPC failed. Ensure supabase/schema.sql has been executed in Supabase.',
      )
    }

    const row = Array.isArray(data) ? data[0] : data
    return {
      allowed: Boolean(row?.allowed),
      currentCount: Number(row?.current_count ?? 1),
      limit,
      retryAfterSeconds,
    }
  }

  // In-memory fallback for local dev before Supabase env vars are configured
  const store = getMemoryStore()
  const now = Date.now()
  const existing = store.rateBuckets.get(bucketKey)
  let nextCount = 1
  if (existing && existing.expiresAtMs > now) {
    nextCount = existing.count + 1
  }
  store.rateBuckets.set(bucketKey, {
    count: nextCount,
    expiresAtMs: now + windowSeconds * 1000,
  })

  return {
    allowed: nextCount <= limit,
    currentCount: nextCount,
    limit,
    retryAfterSeconds,
  }
}

export async function getUsageStatus(params: {
  userId: string | null
  email: string | null
  fingerprintHash: string
  hasValidProCookie: boolean
}): Promise<UsageStatus> {
  const admin = createSupabaseAdminClient()

  if (admin && isSupabaseAdminConfigured()) {
    if (!params.userId) {
      const { data, error } = await admin
        .from('guest_usage')
        .select('generations_used')
        .eq('fingerprint_hash', params.fingerprintHash)
        .maybeSingle()

      if (error) {
        console.error('[AE ScriptFlow] Failed reading guest_usage:', error.message)
        throw new Error(
          'Database query failed. Ensure supabase/schema.sql has been executed in Supabase.',
        )
      }

      const guestUsed = Number(data?.generations_used ?? 0)
      return buildGuestStatus(guestUsed, params.hasValidProCookie)
    }

    const { data, error } = await admin.rpc('sf_sync_user_profile', {
      p_user_id: params.userId,
      p_email: params.email,
      p_fingerprint_hash: params.fingerprintHash,
      p_guest_limit: GUEST_FREE_LIMIT,
      p_grant_pro: params.hasValidProCookie,
      p_pro_source: params.hasValidProCookie ? 'gumroad_code' : null,
    })

    if (error) {
      console.error('[AE ScriptFlow] sf_sync_user_profile failed:', error.message)
      throw new Error(
        'Database profile sync failed. Ensure supabase/schema.sql has been executed in Supabase.',
      )
    }

    const row = Array.isArray(data) ? data[0] : data
    return buildUserStatus({
      userId: params.userId,
      email: params.email,
      freeGenerationsUsed: Number(row?.free_generations_used ?? 0),
      initialGuestUsed: Number(row?.initial_guest_used ?? 0),
      isPro: Boolean(row?.is_pro) || params.hasValidProCookie,
      guestUsed: Number(row?.guest_used ?? 0),
    })
  }

  // Local dev in-memory fallback
  const store = getMemoryStore()
  const guestUsed = store.guestUsage.get(params.fingerprintHash) ?? 0

  if (!params.userId) {
    return buildGuestStatus(guestUsed, params.hasValidProCookie)
  }

  let profile = store.userProfiles.get(params.userId)
  if (!profile) {
    const carried = Math.min(guestUsed, GUEST_FREE_LIMIT)
    profile = {
      email: params.email,
      freeGenerationsUsed: carried,
      initialGuestUsed: carried,
      isPro: params.hasValidProCookie,
      proSource: params.hasValidProCookie ? 'gumroad_code' : null,
    }
    store.userProfiles.set(params.userId, profile)
  } else if (params.hasValidProCookie && !profile.isPro) {
    profile.isPro = true
    profile.proSource = 'gumroad_code'
  }

  return buildUserStatus({
    userId: params.userId,
    email: params.email,
    freeGenerationsUsed: profile.freeGenerationsUsed,
    initialGuestUsed: profile.initialGuestUsed,
    isPro: profile.isPro,
    guestUsed,
  })
}

export async function consumeGeneration(params: {
  userId: string | null
  email: string | null
  fingerprintHash: string
  hasValidProCookie: boolean
}): Promise<ConsumeGenerationResult> {
  const dailyCap = getDailyGlobalCap()
  const admin = createSupabaseAdminClient()

  if (admin && isSupabaseAdminConfigured()) {
    // Unauthenticated guest path
    if (!params.userId) {
      if (params.hasValidProCookie) {
        return {
          ok: true,
          status: buildGuestStatus(0, true),
        }
      }

      const { data, error } = await admin.rpc('sf_consume_guest_generation', {
        p_fingerprint_hash: params.fingerprintHash,
        p_guest_limit: GUEST_FREE_LIMIT,
        p_daily_cap: dailyCap,
      })

      if (error) {
        console.error('[AE ScriptFlow] sf_consume_guest_generation failed:', error.message)
        throw new Error(
          'Database generation RPC failed. Ensure supabase/schema.sql has been executed in Supabase.',
        )
      }

      const row = Array.isArray(data) ? data[0] : data
      const outcome = String(row?.status ?? 'guest_limit_reached')
      const guestUsed = Number(row?.guest_used ?? GUEST_FREE_LIMIT)
      const status = buildGuestStatus(guestUsed, false)

      if (outcome === 'guest_limit_reached') {
        return {
          ok: false,
          code: 'GUEST_LIMIT_REACHED',
          httpStatus: 401,
          message:
            "You've used your 2 free guest generations. Sign in to unlock 3 more free generations.",
          status,
        }
      }

      if (outcome === 'daily_cap_reached') {
        return {
          ok: false,
          code: 'DAILY_CAP_REACHED',
          httpStatus: 503,
          message:
            'Daily free generation capacity has been reached. Please try again tomorrow or upgrade to Pro for unlimited access.',
          status,
        }
      }

      return { ok: true, status }
    }

    // Authenticated user path
    const { data, error } = await admin.rpc('sf_consume_user_generation', {
      p_user_id: params.userId,
      p_email: params.email,
      p_fingerprint_hash: params.fingerprintHash,
      p_guest_limit: GUEST_FREE_LIMIT,
      p_total_limit: TOTAL_FREE_LIMIT,
      p_daily_cap: dailyCap,
      p_cookie_pro: params.hasValidProCookie,
    })

    if (error) {
      console.error('[AE ScriptFlow] sf_consume_user_generation failed:', error.message)
      throw new Error(
        'Database user generation RPC failed. Ensure supabase/schema.sql has been executed in Supabase.',
      )
    }

    const row = Array.isArray(data) ? data[0] : data
    const outcome = String(row?.status ?? 'free_limit_reached')
    const status = buildUserStatus({
      userId: params.userId,
      email: params.email,
      freeGenerationsUsed: Number(row?.free_generations_used ?? TOTAL_FREE_LIMIT),
      initialGuestUsed: Number(row?.initial_guest_used ?? 0),
      isPro: Boolean(row?.is_pro),
      guestUsed: Number(row?.guest_used ?? 0),
    })

    if (outcome === 'free_limit_reached') {
      return {
        ok: false,
        code: 'FREE_LIMIT_REACHED',
        httpStatus: 403,
        message: "You've used all 5 free generations. Upgrade to Pro for unlimited access.",
        status,
      }
    }

    if (outcome === 'daily_cap_reached') {
      return {
        ok: false,
        code: 'DAILY_CAP_REACHED',
        httpStatus: 503,
        message:
          'Daily free generation capacity has been reached. Please try again tomorrow or upgrade to Pro for unlimited access.',
        status,
      }
    }

    return { ok: true, status }
  }

  // Local dev in-memory fallback
  const store = getMemoryStore()
  const today = getTodayUtcDate()
  const dailyCount = store.dailyUsage.get(today) ?? 0

  if (!params.userId) {
    const guestUsed = store.guestUsage.get(params.fingerprintHash) ?? 0
    if (params.hasValidProCookie) {
      return { ok: true, status: buildGuestStatus(guestUsed, true) }
    }

    if (guestUsed >= GUEST_FREE_LIMIT) {
      return {
        ok: false,
        code: 'GUEST_LIMIT_REACHED',
        httpStatus: 401,
        message:
          "You've used your 2 free guest generations. Sign in to unlock 3 more free generations.",
        status: buildGuestStatus(guestUsed, false),
      }
    }

    if (dailyCap > 0 && dailyCount >= dailyCap) {
      return {
        ok: false,
        code: 'DAILY_CAP_REACHED',
        httpStatus: 503,
        message:
          'Daily free generation capacity has been reached. Please try again tomorrow or upgrade to Pro for unlimited access.',
        status: buildGuestStatus(guestUsed, false),
      }
    }

    const nextGuestUsed = guestUsed + 1
    store.guestUsage.set(params.fingerprintHash, nextGuestUsed)
    store.dailyUsage.set(today, dailyCount + 1)

    return {
      ok: true,
      status: buildGuestStatus(nextGuestUsed, false),
    }
  }

  const guestUsed = store.guestUsage.get(params.fingerprintHash) ?? 0
  let profile = store.userProfiles.get(params.userId)
  if (!profile) {
    const carried = Math.min(guestUsed, GUEST_FREE_LIMIT)
    profile = {
      email: params.email,
      freeGenerationsUsed: carried,
      initialGuestUsed: carried,
      isPro: params.hasValidProCookie,
      proSource: params.hasValidProCookie ? 'gumroad_code' : null,
    }
    store.userProfiles.set(params.userId, profile)
  } else if (params.hasValidProCookie && !profile.isPro) {
    profile.isPro = true
    profile.proSource = 'gumroad_code'
  }

  if (profile.isPro) {
    return {
      ok: true,
      status: buildUserStatus({
        userId: params.userId,
        email: params.email,
        freeGenerationsUsed: profile.freeGenerationsUsed,
        initialGuestUsed: profile.initialGuestUsed,
        isPro: true,
        guestUsed,
      }),
    }
  }

  if (profile.freeGenerationsUsed >= TOTAL_FREE_LIMIT) {
    return {
      ok: false,
      code: 'FREE_LIMIT_REACHED',
      httpStatus: 403,
      message: "You've used all 5 free generations. Upgrade to Pro for unlimited access.",
      status: buildUserStatus({
        userId: params.userId,
        email: params.email,
        freeGenerationsUsed: profile.freeGenerationsUsed,
        initialGuestUsed: profile.initialGuestUsed,
        isPro: false,
        guestUsed,
      }),
    }
  }

  if (dailyCap > 0 && dailyCount >= dailyCap) {
    return {
      ok: false,
      code: 'DAILY_CAP_REACHED',
      httpStatus: 503,
      message:
        'Daily free generation capacity has been reached. Please try again tomorrow or upgrade to Pro for unlimited access.',
      status: buildUserStatus({
        userId: params.userId,
        email: params.email,
        freeGenerationsUsed: profile.freeGenerationsUsed,
        initialGuestUsed: profile.initialGuestUsed,
        isPro: false,
        guestUsed,
      }),
    }
  }

  profile.freeGenerationsUsed += 1
  const syncedGuest = Math.max(guestUsed, Math.min(profile.freeGenerationsUsed, GUEST_FREE_LIMIT))
  store.guestUsage.set(params.fingerprintHash, syncedGuest)
  store.dailyUsage.set(today, dailyCount + 1)

  return {
    ok: true,
    status: buildUserStatus({
      userId: params.userId,
      email: params.email,
      freeGenerationsUsed: profile.freeGenerationsUsed,
      initialGuestUsed: profile.initialGuestUsed,
      isPro: false,
      guestUsed: syncedGuest,
    }),
  }
}

export async function setProStatusForUser(params: {
  userId?: string | null
  email?: string | null
  isPro: boolean
  source: 'gumroad_code' | 'lemon_squeezy' | 'manual'
  customerId?: string | null
  subscriptionId?: string | null
  fingerprintHash?: string
}): Promise<boolean> {
  const admin = createSupabaseAdminClient()

  if (admin && isSupabaseAdminConfigured()) {
    const now = new Date().toISOString()

    if (params.userId) {
      // Ensure profile exists first
      if (params.fingerprintHash) {
        await admin.rpc('sf_sync_user_profile', {
          p_user_id: params.userId,
          p_email: params.email ?? null,
          p_fingerprint_hash: params.fingerprintHash,
          p_guest_limit: GUEST_FREE_LIMIT,
          p_grant_pro: params.isPro,
          p_pro_source: params.source,
        })
      }

      const { error } = await admin.from('user_profiles').upsert(
        {
          user_id: params.userId,
          email: params.email ?? null,
          is_pro: params.isPro,
          pro_source: params.source,
          lemon_squeezy_customer_id: params.customerId ?? null,
          lemon_squeezy_subscription_id: params.subscriptionId ?? null,
          pro_activated_at: params.isPro ? now : null,
          updated_at: now,
        },
        { onConflict: 'user_id' },
      )

      if (error) {
        console.error('[AE ScriptFlow] Failed updating user Pro status by userId:', error.message)
        return false
      }
      return true
    }

    if (params.email) {
      const normalizedEmail = params.email.trim().toLowerCase()
      const { data: existing, error: lookupError } = await admin
        .from('user_profiles')
        .select('user_id')
        .ilike('email', normalizedEmail)
        .maybeSingle()

      if (lookupError) {
        console.error('[AE ScriptFlow] Failed looking up user by email:', lookupError.message)
        return false
      }

      if (!existing?.user_id) {
        return false
      }

      const { error } = await admin
        .from('user_profiles')
        .update({
          is_pro: params.isPro,
          pro_source: params.source,
          lemon_squeezy_customer_id: params.customerId ?? null,
          lemon_squeezy_subscription_id: params.subscriptionId ?? null,
          pro_activated_at: params.isPro ? now : null,
          updated_at: now,
        })
        .eq('user_id', existing.user_id)

      if (error) {
        console.error('[AE ScriptFlow] Failed updating user Pro status by email:', error.message)
        return false
      }
      return true
    }

    return false
  }

  // In-memory fallback
  const store = getMemoryStore()
  if (params.userId) {
    const existing = store.userProfiles.get(params.userId) ?? {
      email: params.email ?? null,
      freeGenerationsUsed: 0,
      initialGuestUsed: 0,
      isPro: false,
      proSource: null,
    }
    existing.isPro = params.isPro
    existing.proSource = params.source
    store.userProfiles.set(params.userId, existing)
    return true
  }
  return false
}
