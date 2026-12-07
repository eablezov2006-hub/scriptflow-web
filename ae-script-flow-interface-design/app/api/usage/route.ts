import { NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { buildGuestFingerprint, hasVerifiedProCookie } from '@/lib/security'
import { getUsageStatus } from '@/lib/daily-limit'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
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

    const usage = await getUsageStatus({
      userId,
      email,
      fingerprintHash,
      hasValidProCookie,
    })

    return NextResponse.json(
      { usage },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      },
    )
  } catch (error) {
    console.error('[GET /api/usage] Error:', error)
    return NextResponse.json(
      {
        error: 'Unable to load usage status right now.',
      },
      { status: 500 },
    )
  }
}
