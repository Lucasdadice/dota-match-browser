import { sessionCookie, signSession } from '../_lib/session.js'
import { verifyCallback } from '../_lib/steam.js'

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const secret = process.env.SESSION_SECRET
  if (!secret) return new Response('SESSION_SECRET is not set', { status: 500 })

  const steamId = await verifyCallback(url, url.origin)
  if (!steamId) {
    return new Response(null, { status: 302, headers: { location: `${url.origin}/?login=failed` } })
  }
  return new Response(null, {
    status: 302,
    headers: { location: `${url.origin}/`, 'set-cookie': sessionCookie(signSession(steamId, secret)) },
  })
}
