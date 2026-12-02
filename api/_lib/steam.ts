// Steam sign-in (OpenID 2.0) and the Steam Web API calls the app makes.
// Steam's discovery document (https://steamcommunity.com/openid) names the endpoint below.

export const STEAM_OPENID = 'https://steamcommunity.com/openid/login'
const OPENID_NS = 'http://specs.openid.net/auth/2.0'
const IDENTIFIER_SELECT = `${OPENID_NS}/identifier_select`
const CLAIMED_ID = /^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/
const STEAM_API = 'https://api.steampowered.com'
const STEAMID64_BASE = 76561197960265728n

// Fields Steam must have signed, or the reply could be replayed against another site.
const MUST_BE_SIGNED = ['op_endpoint', 'claimed_id', 'identity', 'return_to', 'response_nonce']
// A reply older than this is refused. Steam itself refuses to verify the same reply
// twice (OpenID 2.0, 11.4.2.1), so this only narrows the window.
const MAX_NONCE_AGE_MS = 5 * 60 * 1000

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

export const callbackPath = '/api/auth/callback'

function returnTo(origin: string, state: string): string {
  return `${origin}${callbackPath}?state=${encodeURIComponent(state)}`
}

/** Where to send the browser to sign in. `state` must also be in a cookie (login CSRF). */
export function loginUrl(origin: string, state: string): string {
  const params = new URLSearchParams({
    'openid.ns': OPENID_NS,
    'openid.mode': 'checkid_setup',
    'openid.return_to': returnTo(origin, state),
    'openid.realm': origin,
    'openid.identity': IDENTIFIER_SELECT,
    'openid.claimed_id': IDENTIFIER_SELECT,
  })
  return `${STEAM_OPENID}?${params}`
}

/**
 * Checks Steam's reply to our login redirect. Returns the SteamID64, or null
 * when the reply is not a genuine, fresh Steam sign-in that this browser started.
 */
export async function verifyCallback(
  url: URL,
  origin: string,
  expectedState: string | null,
  fetchFn: FetchFn = fetch,
  now = Date.now(),
): Promise<string | null> {
  const p = url.searchParams
  // A repeated key could make what we check differ from what Steam verifies.
  for (const key of new Set(p.keys())) if (p.getAll(key).length > 1) return null

  if (!expectedState || p.get('state') !== expectedState) return null
  if (p.get('openid.mode') !== 'id_res') return null
  if (p.get('openid.op_endpoint') !== STEAM_OPENID) return null
  if (p.get('openid.return_to') !== returnTo(origin, expectedState)) return null

  const issued = Date.parse((p.get('openid.response_nonce') ?? '').slice(0, 20))
  if (Number.isNaN(issued) || Math.abs(now - issued) > MAX_NONCE_AGE_MS) return null

  const claimed = p.get('openid.claimed_id') ?? ''
  const match = CLAIMED_ID.exec(claimed)
  if (!match || p.get('openid.identity') !== claimed) return null

  const signed = new Set((p.get('openid.signed') ?? '').split(','))
  if (!MUST_BE_SIGNED.every((f) => signed.has(f))) return null

  // Ask Steam itself whether it signed this reply.
  const body = new URLSearchParams()
  for (const [k, v] of p) if (k.startsWith('openid.')) body.set(k, v)
  body.set('openid.mode', 'check_authentication')

  let text: string
  try {
    const res = await fetchFn(STEAM_OPENID, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })
    if (!res.ok) return null
    text = await res.text()
  } catch {
    return null
  }
  return /^is_valid:true$/m.test(text) ? match[1] : null
}

export function accountIdFromSteamId(steamId: string): number {
  return Number(BigInt(steamId) - STEAMID64_BASE)
}

export interface PlayerSummary {
  steamid: string
  personaname?: string
  avatarmedium?: string
}

export async function playerSummaries(
  steamIds: string[],
  key: string,
  fetchFn: FetchFn = fetch,
): Promise<Map<string, PlayerSummary>> {
  const out = new Map<string, PlayerSummary>()
  for (let i = 0; i < steamIds.length; i += 100) {
    const batch = steamIds.slice(i, i + 100)
    const url = new URL(`${STEAM_API}/ISteamUser/GetPlayerSummaries/v2/`)
    url.searchParams.set('key', key)
    url.searchParams.set('steamids', batch.join(','))
    const res = await fetchFn(url.toString())
    if (!res.ok) throw new Error(`GetPlayerSummaries ${res.status}`)
    const json = (await res.json()) as { response?: { players?: PlayerSummary[] } }
    for (const player of json.response?.players ?? []) out.set(player.steamid, player)
  }
  return out
}

export interface Friend {
  steamId: string
  accountId: number
  name: string | null
  avatar: string | null
  friendSince: number
}

export type FriendsResult = { status: 'ok'; friends: Friend[] } | { status: 'private' }

export async function steamFriends(
  steamId: string,
  key: string,
  fetchFn: FetchFn = fetch,
): Promise<FriendsResult> {
  const url = new URL(`${STEAM_API}/ISteamUser/GetFriendList/v1/`)
  url.searchParams.set('key', key)
  url.searchParams.set('steamid', steamId)
  url.searchParams.set('relationship', 'friend')

  const res = await fetchFn(url.toString())
  // Valve: "If a user's friend list is marked as private, then GetFriendList will return an HTTP 401"
  if (res.status === 401) return { status: 'private' }
  if (!res.ok) throw new Error(`GetFriendList ${res.status}`)

  const json = (await res.json()) as {
    friendslist?: { friends?: Array<{ steamid: string; friend_since: number }> }
  }
  const list = json.friendslist?.friends ?? []
  const summaries = await playerSummaries(list.map((f) => f.steamid), key, fetchFn)

  return {
    status: 'ok',
    friends: list.map((f) => {
      const s = summaries.get(f.steamid)
      return {
        steamId: f.steamid,
        accountId: accountIdFromSteamId(f.steamid),
        name: s?.personaname ?? null,
        avatar: s?.avatarmedium ?? null,
        friendSince: f.friend_since,
      }
    }),
  }
}
