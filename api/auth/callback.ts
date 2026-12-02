import {
  STATE_COOKIE,
  clearedStateCookie,
  readCookie,
  sessionCookie,
  signSession,
} from '../_lib/session.js'
import { verifyCallback } from '../_lib/steam.js'

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const secret = process.env.SESSION_SECRET
  if (!secret) return new Response('SESSION_SECRET is not set', { status: 500 })

  const steamId = await verifyCallback(url, url.origin, readCookie(request, STATE_COOKIE))

  const headers = new Headers({ location: steamId ? `${url.origin}/` : `${url.origin}/?login=failed` })
  headers.append('set-cookie', clearedStateCookie())
  if (steamId) headers.append('set-cookie', sessionCookie(signSession(steamId, secret)))
  return new Response(null, { status: 302, headers })
}
