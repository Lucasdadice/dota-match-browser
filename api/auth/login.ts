import { randomBytes } from 'node:crypto'
import { stateCookie } from '../_lib/session.js'
import { loginUrl } from '../_lib/steam.js'

export function GET(request: Request): Response {
  const origin = new URL(request.url).origin
  const state = randomBytes(24).toString('base64url')
  return new Response(null, {
    status: 302,
    headers: { location: loginUrl(origin, state), 'set-cookie': stateCookie(state) },
  })
}
