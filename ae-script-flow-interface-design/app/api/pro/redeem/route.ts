import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import {
  PRO_COOKIE_NAME,
  buildGuestFingerprint,
  buildIpHash,
  createProCookieToken,
  verifyProAccessCode,
} from '@/lib/security'
import { checkRateLimit, getUsageStatus, setProStatusForUser } from '@/lib/daily-limit'

export const dynamic = 'force-dynamic'

const redeemSchema = z.object({
  code: z.string().trim().min(1, 'Please enter an access code.').max(128),
})

export async function POST(request: Request) {
  try {
    // Rate-limit code redemption attempts to prevent brute-forcing
    const ipHash = buildIpHash(request)
    const rateLimit = await checkRateLimit(ipHash, 'pro_redeem', 10)
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many attempts. Please wait ${rateLimit.retryAfterSeconds}s and try again.`,
          code: 'RATE_LIMITED',
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.retryAfterSeconds) },
        },
      )
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const parsed = redeemSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please enter an access code.' },
        { status: 400 },
      )
    }

    if (!verifyProAccessCode(parsed.data.code)) {
      return NextResponse.json(
        { error: 'Invalid code. Please check your purchase receipt.' },
        { status: 400 },
      )
    }

    const supabase = await createSupabaseServerClient()
    let userId: string | null = null
    let email: string | null = null

    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        userId = user.id
        email = user.email ?? null
      }
    }

    const fingerprintHash = buildGuestFingerprint(request)

    if (userId) {
      await setProStatusForUser({
        userId,
        email,
        isPro: true,
        source: 'gumroad_code',
        fingerprintHash,
      })
    }

    const usage = await getUsageStatus({
      userId,
      email,
      fingerprintHash,
      hasValidProCookie: true,
    })

    const response = NextResponse.json(
      {
        ok: true,
        message: 'Lifetime Pass activated! Unlimited generations unlocked.',
        usage,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    )

    response.cookies.set(PRO_COOKIE_NAME, createProCookieToken('gumroad_code'), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 5,
    })

    return response
  } catch (error) {
    console.error('[POST /api/pro/redeem] Error:', error)
    return NextResponse.json(
      { error: 'Unable to verify access code right now. Please try again.' },
      { status: 500 },
    )
  }
}
