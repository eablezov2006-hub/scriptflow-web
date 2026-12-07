import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { buildGuestFingerprint, buildIpHash, hasVerifiedProCookie } from '@/lib/security'
import { checkRateLimit, consumeGeneration } from '@/lib/daily-limit'
import { generateMockExpression } from '@/lib/mock-generator'

export const dynamic = 'force-dynamic'

const generateRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(3, 'Please describe your animation in at least 3 characters.')
    .max(1000, 'Prompt must be 1000 characters or fewer.'),
})

export async function POST(request: Request) {
  try {
    // 1. Per-IP per-minute rate limit (API cost & bot protection)
    const ipHash = buildIpHash(request)
    const rateLimit = await checkRateLimit(ipHash, 'generate')
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please wait ${rateLimit.retryAfterSeconds}s and try again.`,
          code: 'RATE_LIMITED',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfterSeconds),
            'Cache-Control': 'no-store',
          },
        },
      )
    }

    // 2. Validate payload
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.', code: 'INVALID_BODY' },
        { status: 400 },
      )
    }

    const parsed = generateRequestSchema.safeParse(body)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid prompt.'
      return NextResponse.json(
        { error: firstIssue, code: 'INVALID_PROMPT' },
        { status: 400 },
      )
    }

    // 3. Resolve authenticated user (server-verified via Supabase) & Pro cookie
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
    const hasValidProCookie = await hasVerifiedProCookie()

    // 4. Enforce 2-step free tier limit + daily global cap atomically on the server
    const quota = await consumeGeneration({
      userId,
      email,
      fingerprintHash,
      hasValidProCookie,
    })

    if (!quota.ok) {
      return NextResponse.json(
        {
          error: quota.message,
          code: quota.code,
          usage: quota.status,
        },
        {
          status: quota.httpStatus,
          headers: {
            'Cache-Control': 'no-store',
          },
        },
      )
    }

    // 5. Generate expression on the server
    const expression = generateMockExpression(parsed.data.prompt)

    return NextResponse.json(
      {
        expression,
        usage: quota.status,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    )
  } catch (error) {
    console.error('[POST /api/generate] Error:', error)
    return NextResponse.json(
      {
        error: 'Something went wrong while generating your expression. Please try again.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 },
    )
  }
}
