import type { SupabaseClient } from '@supabase/supabase-js'
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from '@/lib/supabase/server'
import {
  FREE_GENERATION_LIMIT,
  type UsageStatus,
} from '@/lib/usage-types'

export { FREE_GENERATION_LIMIT }
export type { UsageStatus }

export function getDailyGlobalCap(): number {
  // Temporarily raised default from 300 to 10000 while free-tier limits are relaxed
  const raw = Number(process.env.DAILY_FREE_GENERATION_CAP ?? '10000')
  if (!Number.isFinite(raw) || raw < 0) return 10000
  return Math.floor(raw)
}

export function getRateLimitPerMinute(): number {
  // Temporarily raised default from 5 to 60 while free-tier limits are relaxed
  const raw = Number(process.env.RATE_LIMIT_PER_MINUTE ?? '60')
  if (!Number.isFinite(raw) || raw <= 0) return 60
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
      code: 'FREE_LIMIT_REACHED' | 'DAILY_CAP_REACHED'
      httpStatus: number
      message: string
      status: UsageStatus
    }

// ============================================================================
// Local-development / resilience in-memory fallback
// ============================================================================
type MemoryRateBucket = {
  count: number
  expiresAtMs: number
}

type MemoryStore = {
  usageByFingerprint: Map<string, number>
  dailyUsage: Map<string, number>
  rateBuckets: Map<string, MemoryRateBucket>
  warnedFallback: boolean
}

const globalForStore = globalThis as unknown as { __sfMemoryStore?: MemoryStore }

function getMemoryStore(warnIfFallback = false): MemoryStore {
  if (!globalForStore.__sfMemoryStore) {
    globalForStore.__sfMemoryStore = {
      usageByFingerprint: new Map(),
      dailyUsage: new Map(),
      rateBuckets: new Map(),
      warnedFallback: false,
    }
  }
  const store = globalForStore.__sfMemoryStore
  if (warnIfFallback && !store.warnedFallback) {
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

function buildUsageStatus(used: number, isPro: boolean): UsageStatus {
  const clampedUsed = Math.min(Math.max(used, 0), FREE_GENERATION_LIMIT)

  if (isPro) {
    return {
      tier: 'pro',
      isPro: true,
      remaining: null,
      limit: FREE_GENERATION_LIMIT,
      used: clampedUsed,
      limitState: 'ok',
    }
  }

  const remaining = Math.max(0, FREE_GENERATION_LIMIT - clampedUsed)
  return {
    tier: 'free',
    isPro: false,
    remaining,
    limit: FREE_GENERATION_LIMIT,
    used: clampedUsed,
    limitState: remaining <= 0 ? 'free_limit_reached' : 'ok',
  }
}

async function consumeGenerationDirectTable(
  admin: SupabaseClient,
  fingerprintHash: string,
  dailyCap: number,
): Promise<ConsumeGenerationResult> {
  const today = getTodayUtcDate()
  const nowIso = new Date().toISOString()

  const { data: guestRow, error: guestReadError } = await admin
    .from('guest_usage')
    .select('generations_used')
    .eq('fingerprint_hash', fingerprintHash)
    .maybeSingle()

  if (guestReadError) {
    console.error('[AE ScriptFlow] Direct guest_usage read failed:', guestReadError.message)
    throw new Error('Failed reading usage state from database.')
  }

  const used = Number(guestRow?.generations_used ?? 0)
  if (used >= FREE_GENERATION_LIMIT) {
    return {
      ok: false,
      code: 'FREE_LIMIT_REACHED',
      httpStatus: 403,
      message: `You've used all ${FREE_GENERATION_LIMIT} free generations. Upgrade to Pro for unlimited access.`,
      status: buildUsageStatus(used, false),
    }
  }

  let dailyCount: number | null = null
  if (dailyCap > 0) {
    const { data: dailyRow, error: dailyReadError } = await admin
      .from('daily_global_usage')
      .select('free_generations_count')
      .eq('usage_date', today)
      .maybeSingle()

    if (!dailyReadError) {
      dailyCount = Number(dailyRow?.free_generations_count ?? 0)
      if (dailyCount >= dailyCap) {
        return {
          ok: false,
          code: 'DAILY_CAP_REACHED',
          httpStatus: 503,
          message:
            'Daily free generation capacity has been reached. Please try again tomorrow or upgrade to Pro for unlimited access.',
          status: buildUsageStatus(used, false),
        }
      }
    }
  }

  const nextUsed = used + 1
  const { error: upsertError } = await admin.from('guest_usage').upsert(
    {
      fingerprint_hash: fingerprintHash,
      generations_used: nextUsed,
      last_used_at: nowIso,
    },
    { onConflict: 'fingerprint_hash' },
  )

  if (upsertError) {
    console.error('[AE ScriptFlow] Direct guest_usage upsert failed:', upsertError.message)
    throw new Error('Failed updating usage state in database.')
  }

  if (dailyCount !== null) {
    await admin.from('daily_global_usage').upsert(
      {
        usage_date: today,
        free_generations_count: dailyCount + 1,
        updated_at: nowIso,
      },
      { onConflict: 'usage_date' },
    )
  }

  return {
    ok: true,
    status: buildUsageStatus(nextUsed, false),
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

    if (!error) {
      const row = Array.isArray(data) ? data[0] : data
      if (row && typeof row.allowed === 'boolean') {
        return {
          allowed: row.allowed,
          currentCount: Number(row.current_count ?? 1),
          limit,
          retryAfterSeconds,
        }
      }
    } else {
      console.error(
        '[AE ScriptFlow] sf_check_rate_limit RPC failed, using in-memory fallback:',
        error.code,
        error.message,
      )
    }
  }

  // In-memory fallback (local dev or if rate-limit RPC is unavailable)
  const store = getMemoryStore(false)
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
  fingerprintHash: string
  hasValidProCookie: boolean
}): Promise<UsageStatus> {
  if (params.hasValidProCookie) {
    return buildUsageStatus(0, true)
  }

  const admin = createSupabaseAdminClient()
  if (admin && isSupabaseAdminConfigured()) {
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

    const used = Number(data?.generations_used ?? 0)
    return buildUsageStatus(used, false)
  }

  // Local dev in-memory fallback
  const store = getMemoryStore(true)
  const used = store.usageByFingerprint.get(params.fingerprintHash) ?? 0
  return buildUsageStatus(used, false)
}

export async function consumeGeneration(params: {
  fingerprintHash: string
  hasValidProCookie: boolean
}): Promise<ConsumeGenerationResult> {
  if (params.hasValidProCookie) {
    return {
      ok: true,
      status: buildUsageStatus(0, true),
    }
  }

  const dailyCap = getDailyGlobalCap()
  const admin = createSupabaseAdminClient()

  if (admin && isSupabaseAdminConfigured()) {
    const { data, error } = await admin.rpc('sf_consume_guest_generation', {
      p_fingerprint_hash: params.fingerprintHash,
      p_guest_limit: FREE_GENERATION_LIMIT,
      p_daily_cap: dailyCap,
    })

    const row = Array.isArray(data) ? data[0] : data

    if (error || !row || typeof row.status !== 'string') {
      if (error) {
        console.error(
          '[AE ScriptFlow] sf_consume_guest_generation RPC failed, falling back to direct table update:',
          error.code,
          error.message,
        )
      }
      return consumeGenerationDirectTable(admin, params.fingerprintHash, dailyCap)
    }

    const outcome = row.status
    const used = Number(row.guest_used ?? 0)
    const status = buildUsageStatus(used, false)

    if (outcome === 'free_limit_reached' || outcome === 'guest_limit_reached') {
      // Guard against an outdated RPC rejecting below FREE_GENERATION_LIMIT (1000)
      if (used < FREE_GENERATION_LIMIT) {
        return consumeGenerationDirectTable(admin, params.fingerprintHash, dailyCap)
      }

      return {
        ok: false,
        code: 'FREE_LIMIT_REACHED',
        httpStatus: 403,
        message: `You've used all ${FREE_GENERATION_LIMIT} free generations. Upgrade to Pro for unlimited access.`,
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

    if (outcome === 'ok') {
      return { ok: true, status }
    }

    return consumeGenerationDirectTable(admin, params.fingerprintHash, dailyCap)
  }

  // Local dev in-memory fallback
  const store = getMemoryStore(true)
  const today = getTodayUtcDate()
  const dailyCount = store.dailyUsage.get(today) ?? 0
  const used = store.usageByFingerprint.get(params.fingerprintHash) ?? 0

  if (used >= FREE_GENERATION_LIMIT) {
    return {
      ok: false,
      code: 'FREE_LIMIT_REACHED',
      httpStatus: 403,
      message: `You've used all ${FREE_GENERATION_LIMIT} free generations. Upgrade to Pro for unlimited access.`,
      status: buildUsageStatus(used, false),
    }
  }

  if (dailyCap > 0 && dailyCount >= dailyCap) {
    return {
      ok: false,
      code: 'DAILY_CAP_REACHED',
      httpStatus: 503,
      message:
        'Daily free generation capacity has been reached. Please try again tomorrow or upgrade to Pro for unlimited access.',
      status: buildUsageStatus(used, false),
    }
  }

  const nextUsed = used + 1
  store.usageByFingerprint.set(params.fingerprintHash, nextUsed)
  store.dailyUsage.set(today, dailyCount + 1)

  return {
    ok: true,
    status: buildUsageStatus(nextUsed, false),
  }
}

export async function setProStatusForUser(params: {
  userId?: string | null
  email?: string | null
  isPro: boolean
  source: 'gumroad_code' | 'lemon_squeezy' | 'manual'
  customerId?: string | null
  subscriptionId?: string | null
}): Promise<boolean> {
  const admin = createSupabaseAdminClient()

  if (admin && isSupabaseAdminConfigured()) {
    const now = new Date().toISOString()

    if (params.userId) {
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

  return Boolean(params.userId || params.email)
}
