// The session is a cookie holding "<steamId>.<expiry>.<hmac>", signed with SESSION_SECRET.
// Nothing is stored on the server.
import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'dmb_session'
// Ties Steam's reply to the browser that started the sign-in (login CSRF).
export const STATE_COOKIE = 'dmb_login_state'
const STATE_MAX_AGE_SECONDS = 10 * 60
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30

function hmac(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function signSession(steamId: string, secret: string, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + MAX_AGE_SECONDS
  const payload = `${steamId}.${expires}`
  return `${payload}.${hmac(payload, secret)}`
}

/** Returns the SteamID in a valid, unexpired session value, else null. */
export function readSession(value: string, secret: string, now = Date.now()): string | null {
  const parts = value.split('.')
  if (parts.length !== 3) return null
  const [steamId, expires, sig] = parts
  if (!/^\d{17}$/.test(steamId) || !/^\d+$/.test(expires)) return null

  const expected = Buffer.from(hmac(`${steamId}.${expires}`, secret))
  const given = Buffer.from(sig)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  if (Number(expires) * 1000 <= now) return null
  return steamId
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get('cookie') ?? ''
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim()
  }
  return null
}

export function sessionCookie(value: string): string {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}`
}

export function stateCookie(state: string): string {
  return `${STATE_COOKIE}=${state}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=${STATE_MAX_AGE_SECONDS}`
}

export function clearedStateCookie(): string {
  return `${STATE_COOKIE}=; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
}

export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
}

/** The signed-in SteamID for this request, or null. */
export function sessionSteamId(req: Request): string | null {
  const secret = process.env.SESSION_SECRET
  const value = readCookie(req, SESSION_COOKIE)
  if (!secret || !value) return null
  return readSession(value, secret)
}
