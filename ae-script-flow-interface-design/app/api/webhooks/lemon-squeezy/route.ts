import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { setProStatusForUser } from '@/lib/daily-limit'

export const dynamic = 'force-dynamic'

type LemonSqueezyWebhookPayload = {
  meta?: {
    event_name?: string
    custom_data?: {
      user_id?: string
    }
  }
  data?: {
    id?: string
    attributes?: {
      user_email?: string
      customer_id?: number | string
      status?: string
    }
  }
}

function verifyLemonSqueezySignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false
  const digest = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const expected = Buffer.from(digest, 'utf8')
  const received = Buffer.from(signatureHeader.trim(), 'utf8')

  if (expected.length !== received.length) return false
  return crypto.timingSafeEqual(expected, received)
}

export async function POST(request: Request) {
  const secret = process.env.LEMON_SQUEEZY_WEBHOOK_SECRET
  if (!secret) {
    return NextResponse.json(
      { error: 'Lemon Squeezy webhook secret is not configured.' },
      { status: 503 },
    )
  }

  const rawBody = await request.text()
  const signature = request.headers.get('x-signature')

  if (!verifyLemonSqueezySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 })
  }

  let payload: LemonSqueezyWebhookPayload
  try {
    payload = JSON.parse(rawBody) as LemonSqueezyWebhookPayload
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 })
  }

  const eventName = payload.meta?.event_name ?? ''
  const userId = payload.meta?.custom_data?.user_id ?? null
  const email = payload.data?.attributes?.user_email ?? null
  const customerId =
    payload.data?.attributes?.customer_id !== undefined
      ? String(payload.data.attributes.customer_id)
      : null
  const subscriptionId = payload.data?.id ? String(payload.data.id) : null
  const subStatus = payload.data?.attributes?.status ?? ''

  const grantEvents = new Set([
    'order_created',
    'subscription_created',
    'subscription_resumed',
    'subscription_payment_success',
  ])
  const revokeEvents = new Set(['subscription_expired', 'order_refunded'])

  let targetPro: boolean | null = null
  if (grantEvents.has(eventName)) {
    targetPro = true
  } else if (revokeEvents.has(eventName)) {
    targetPro = false
  } else if (eventName === 'subscription_updated') {
    if (subStatus === 'active' || subStatus === 'on_trial') {
      targetPro = true
    } else if (subStatus === 'expired' || subStatus === 'unpaid') {
      targetPro = false
    }
  }

  if (targetPro === null) {
    return NextResponse.json({ received: true, ignored: eventName || 'unknown' }, { status: 200 })
  }

  if (!userId && !email) {
    return NextResponse.json(
      { error: 'Missing user_id and user_email in webhook payload.' },
      { status: 400 },
    )
  }

  const updated = await setProStatusForUser({
    userId,
    email,
    isPro: targetPro,
    source: 'lemon_squeezy',
    customerId,
    subscriptionId,
  })

  return NextResponse.json(
    {
      received: true,
      event: eventName,
      updated,
    },
    { status: 200 },
  )
}
