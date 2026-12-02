import { describe, expect, it, vi } from 'vitest'
import {
  STEAM_OPENID,
  accountIdFromSteamId,
  loginUrl,
  steamFriends,
  verifyCallback,
} from '../../api/_lib/steam.js'

const ORIGIN = 'https://dota.example.com'
const STATE = 'state123'
const RETURN_TO = `${ORIGIN}/api/auth/callback?state=${STATE}`
const NOW = Date.parse('2026-12-02T10:01:00Z')
const STEAM_ID = '76561198024393664'

function steamReply(overrides: Record<string, string | null> = {}): URL {
  const claimed = `https://steamcommunity.com/openid/id/${STEAM_ID}`
  const params: Record<string, string | null> = {
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'id_res',
    'openid.op_endpoint': STEAM_OPENID,
    'openid.claimed_id': claimed,
    'openid.identity': claimed,
    'openid.return_to': RETURN_TO,
    'openid.response_nonce': '2026-12-02T10:00:00Zabc',
    'openid.assoc_handle': '1234567890',
    'openid.signed': 'signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',
    'openid.sig': 'c2lnbmF0dXJl',
    ...overrides,
  }
  const url = new URL(RETURN_TO)
  for (const [k, v] of Object.entries(params)) if (v !== null) url.searchParams.append(k, v)
  return url
}

function steamSays(body: string) {
  return vi.fn(async () => new Response(body, { status: 200 }))
}

describe('loginUrl', () => {
  it('asks Steam to identify the user and come back to our callback', () => {
    const url = new URL(loginUrl(ORIGIN, STATE))
    expect(url.origin + url.pathname).toBe(STEAM_OPENID)
    expect(url.searchParams.get('openid.mode')).toBe('checkid_setup')
    expect(url.searchParams.get('openid.return_to')).toBe(RETURN_TO)
    expect(url.searchParams.get('openid.realm')).toBe(ORIGIN)
    expect(url.searchParams.get('openid.claimed_id')).toBe(
      'http://specs.openid.net/auth/2.0/identifier_select',
    )
  })
})

describe('verifyCallback', () => {
  it('returns the SteamID when Steam confirms the reply', async () => {
    const fetchFn = steamSays('ns:http://specs.openid.net/auth/2.0\nis_valid:true\n')
    await expect(verifyCallback(steamReply(), ORIGIN, STATE, fetchFn, NOW)).resolves.toBe(STEAM_ID)

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(STEAM_OPENID)
    const sent = new URLSearchParams(init.body as string)
    expect(sent.get('openid.mode')).toBe('check_authentication')
    expect(sent.get('openid.sig')).toBe('c2lnbmF0dXJl')
  })

  it('rejects a reply Steam says is not valid', async () => {
    const fetchFn = steamSays('ns:http://specs.openid.net/auth/2.0\nis_valid:false\n')
    await expect(verifyCallback(steamReply(), ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
  })

  it('rejects a claimed_id that is not a Steam id, without asking Steam', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const forged = 'https://evil.example.com/openid/id/76561198024393664'
    const reply = steamReply({ 'openid.claimed_id': forged, 'openid.identity': forged })
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects a reply meant for another site', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const reply = steamReply({ 'openid.return_to': `https://other.example.com/api/auth/callback?state=${STATE}` })
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects a reply from another OpenID provider', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const reply = steamReply({ 'openid.op_endpoint': 'https://evil.example.com/openid/login' })
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
  })

  it('rejects a reply whose signature leaves out return_to', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const reply = steamReply({ 'openid.signed': 'signed,op_endpoint,claimed_id,identity,response_nonce' })
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
  })

  it('rejects a cancelled sign-in', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const reply = steamReply({ 'openid.mode': 'cancel' })
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
  })

  it('rejects when identity and claimed_id differ', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const reply = steamReply({ 'openid.identity': 'https://steamcommunity.com/openid/id/76561198000000000' })
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
  })

  it('rejects a reply whose state is not the one we started with', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    await expect(verifyCallback(steamReply(), ORIGIN, 'other-state', fetchFn, NOW)).resolves.toBeNull()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects a reply that repeats an openid parameter', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const reply = steamReply()
    reply.searchParams.append('openid.claimed_id', 'https://steamcommunity.com/openid/id/76561198000000000')
    await expect(verifyCallback(reply, ORIGIN, STATE, fetchFn, NOW)).resolves.toBeNull()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects a reply whose nonce is more than five minutes old', async () => {
    const fetchFn = steamSays('is_valid:true\n')
    const later = Date.parse('2026-12-02T10:06:00Z')
    await expect(verifyCallback(steamReply(), ORIGIN, STATE, fetchFn, later)).resolves.toBeNull()
  })
})

describe('accountIdFromSteamId', () => {
  it('turns a SteamID64 into the 32-bit id OpenDota uses', () => {
    expect(accountIdFromSteamId(STEAM_ID)).toBe(64127936)
  })
})

describe('steamFriends', () => {
  function routes(map: Record<string, Response>) {
    return vi.fn(async (input: string | URL | Request) => {
      const url = String(input)
      for (const [part, res] of Object.entries(map)) if (url.includes(part)) return res.clone()
      throw new Error(`unexpected ${url}`)
    })
  }

  it('lists friends with names and avatars', async () => {
    const fetchFn = routes({
      GetFriendList: Response.json({
        friendslist: {
          friends: [
            { steamid: '76561198046980128', relationship: 'friend', friend_since: 1300000000 },
          ],
        },
      }),
      GetPlayerSummaries: Response.json({
        response: {
          players: [
            { steamid: '76561198046980128', personaname: 'Barsne', avatarmedium: 'https://a/b.jpg' },
          ],
        },
      }),
    })
    const result = await steamFriends(STEAM_ID, 'KEY', fetchFn)
    expect(result).toEqual({
      status: 'ok',
      friends: [
        {
          steamId: '76561198046980128',
          accountId: 86714400,
          name: 'Barsne',
          avatar: 'https://a/b.jpg',
          friendSince: 1300000000,
        },
      ],
    })
    const listUrl = new URL(String(fetchFn.mock.calls[0][0]))
    expect(listUrl.searchParams.get('key')).toBe('KEY')
    expect(listUrl.searchParams.get('steamid')).toBe(STEAM_ID)
  })

  it('reports a private friends list (Steam answers 401)', async () => {
    const fetchFn = routes({ GetFriendList: new Response('', { status: 401 }) })
    await expect(steamFriends(STEAM_ID, 'KEY', fetchFn)).resolves.toEqual({ status: 'private' })
  })

  it('asks for summaries in batches of 100', async () => {
    const friends = Array.from({ length: 150 }, (_, i) => ({
      steamid: String(76561198000000000n + BigInt(i)),
      relationship: 'friend',
      friend_since: 0,
    }))
    const fetchFn = routes({
      GetFriendList: Response.json({ friendslist: { friends } }),
      GetPlayerSummaries: Response.json({ response: { players: [] } }),
    })
    const result = await steamFriends(STEAM_ID, 'KEY', fetchFn)
    const summaryCalls = fetchFn.mock.calls.filter(([u]) => String(u).includes('GetPlayerSummaries'))
    expect(summaryCalls).toHaveLength(2)
    expect(new URL(String(summaryCalls[0][0])).searchParams.get('steamids')!.split(',')).toHaveLength(100)
    expect(result.status === 'ok' && result.friends).toHaveLength(150)
  })
})
