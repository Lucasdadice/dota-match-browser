import { sessionSteamId } from './_lib/session.js'
import { steamFriends } from './_lib/steam.js'

const noStore = { 'cache-control': 'private, no-store' }

export async function GET(request: Request): Promise<Response> {
  const steamId = sessionSteamId(request)
  if (!steamId) return Response.json({ error: 'signed_out' }, { status: 401, headers: noStore })

  const key = process.env.STEAM_API_KEY
  if (!key) return Response.json({ error: 'no_steam_key' }, { status: 503, headers: noStore })

  try {
    return Response.json(await steamFriends(steamId, key), { headers: noStore })
  } catch (err) {
    console.error('steam friends failed', err)
    return Response.json({ error: 'steam_unavailable' }, { status: 502, headers: noStore })
  }
}
