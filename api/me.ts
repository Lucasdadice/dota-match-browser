import { sessionSteamId } from './_lib/session.js'
import { accountIdFromSteamId, playerSummaries } from './_lib/steam.js'

const noStore = { 'cache-control': 'private, no-store' }

export async function GET(request: Request): Promise<Response> {
  const steamId = sessionSteamId(request)
  if (!steamId) return Response.json({ error: 'signed_out' }, { status: 401, headers: noStore })

  let name: string | null = null
  let avatar: string | null = null
  const key = process.env.STEAM_API_KEY
  if (key) {
    try {
      const me = (await playerSummaries([steamId], key)).get(steamId)
      name = me?.personaname ?? null
      avatar = me?.avatarmedium ?? null
    } catch {
      // Name and avatar are nice to have; the ids are what the app needs.
    }
  }

  return Response.json(
    { steamId, accountId: accountIdFromSteamId(steamId), name, avatar },
    { headers: noStore },
  )
}
