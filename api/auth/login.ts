import { loginUrl } from '../_lib/steam.js'

export function GET(request: Request): Response {
  const origin = new URL(request.url).origin
  return new Response(null, { status: 302, headers: { location: loginUrl(origin) } })
}
