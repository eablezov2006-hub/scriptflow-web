import crypto from 'node:crypto'
import { cookies } from 'next/headers'

export const PRO_COOKIE_NAME = 'sf_pro_token'

function getSigningSecret(): string {
  const secret =
    process.env.USAGE_HASH_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-insecure-scriptflow-secret-change-in-prod'
  return secret
}

export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    const firstIp = forwardedFor
      .split(',')
      .map((part) => part.trim())
      .find(Boolean)
    if (firstIp) return firstIp
  }

  const realIp =
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-vercel-forwarded-for')

  if (realIp?.trim()) {
    return realIp.trim()
  }

  return '127.0.0.1'
}

export function buildGuestFingerprint(request: Request): string {
  const ip = extractClientIp(request).toLowerCase()
  const userAgent = (request.headers.get('user-agent') || 'unknown').trim().slice(0, 512)
  const payload = `guest:v1:${ip}|${userAgent}`

  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex')
}

export function buildIpHash(request: Request): string {
  const ip = extractClientIp(request).toLowerCase()
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(`ip:v1:${ip}`)
    .digest('hex')
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url')
}

export function createProCookieToken(source: 'gumroad_code' | 'lemon_squeezy' = 'gumroad_code'): string {
  const payload = JSON.stringify({
    v: 1,
    pro: true,
    src: source,
    iat: Math.floor(Date.now() / 1000),
  })
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url')
  const signature = signPayload(payloadB64)
  return `${payloadB64}.${signature}`
}

export function verifyProCookieToken(token: string | undefined | null): boolean {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [payloadB64, signature] = parts
  if (!payloadB64 || !signature) return false

  const expected = signPayload(payloadB64)
  const sigBuf = Buffer.from(signature, 'utf8')
  const expBuf = Buffer.from(expected, 'utf8')

  if (sigBuf.length !== expBuf.length) return false
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    return parsed?.v === 1 && parsed?.pro === true
  } catch {
    return false
  }
}

export async function hasVerifiedProCookie(): Promise<boolean> {
  const cookieStore = await cookies()
  const token = cookieStore.get(PRO_COOKIE_NAME)?.value
  return verifyProCookieToken(token)
}

export function verifyProAccessCode(candidate: string): boolean {
  const normalized = candidate.trim().toUpperCase()
  if (!normalized) return false

  const rawCodes = process.env.PRO_ACCESS_CODES || 'FLOW2026'
  const validCodes = rawCodes
    .split(',')
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean)

  for (const valid of validCodes) {
    const a = Buffer.from(normalized, 'utf8')
    const b = Buffer.from(valid, 'utf8')
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true
    }
  }

  return false
}
