import { NextResponse } from 'next/server'
import { buildGuestFingerprint, hasVerifiedProCookie } from '@/lib/security'
import { getUsageStatus } from '@/lib/daily-limit'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const fingerprintHash = buildGuestFingerprint(request)
    const hasValidProCookie = await hasVerifiedProCookie()

    const usage = await getUsageStatus({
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
