import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as login } from '../../api/auth/login.js'
import { GET as callback } from '../../api/auth/callback.js'
import { GET as logout } from '../../api/auth/logout.js'
import { GET as me } from '../../api/me.js'
import { GET as friends } from '../../api/friends.js'
import { SESSION_COOKIE, STATE_COOKIE, signSession } from '../../api/_lib/session.js'
import { STEAM_OPENID } from '../../api/_lib/steam.js'

const ORIGIN = 'https://dota.example.com'
const SECRET = 'test-secret-0123456789abcdef'
const STEAM_ID = '76561198024393664'

function signedIn(path: string) {
  const cookie = `${SESSION_COOKIE}=${signSession(STEAM_ID, SECRET)}`
  return new Request(`${ORIGIN}${path}`, { headers: { cookie } })
}

beforeEach(() => {
  vi.stubEnv('SESSION_SECRET', SECRET)
  vi.stubEnv('STEAM_API_KEY', 'KEY')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('GET /api/auth/login', () => {
  it('redirects to Steam with our callback', async () => {
    const res = await login(new Request(`${ORIGIN}/api/auth/login`))
    expect(res.status).toBe(302)
    const to = new URL(res.headers.get('location')!)
    expect(to.origin + to.pathname).toBe(STEAM_OPENID)
    const returnTo = new URL(to.searchParams.get('openid.return_to')!)
    expect(returnTo.origin + returnTo.pathname).toBe(`${ORIGIN}/api/auth/callback`)
    const state = returnTo.searchParams.get('state')!
    expect(state).toMatch(/^[\w-]{20,}$/)
    const cookie = res.headers.get('set-cookie')!
    expect(cookie).toContain(`${STATE_COOKIE}=${state}`)
    expect(cookie).toContain('HttpOnly')
  })
})

describe('GET /api/auth/callback', () => {
  function reply(stateCookie = 'st8') {
    const returnTo = `${ORIGIN}/api/auth/callback?state=st8`
    const claimed = `https://steamcommunity.com/openid/id/${STEAM_ID}`
    const p = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0',
      'openid.mode': 'id_res',
      'openid.op_endpoint': STEAM_OPENID,
      'openid.claimed_id': claimed,
      'openid.identity': claimed,
      'openid.return_to': returnTo,
      'openid.response_nonce': `${new Date().toISOString().slice(0, 19)}Zn`,
      'openid.assoc_handle': 'h',
      'openid.signed': 'signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle',
      'openid.sig': 's',
    })
    return new Request(`${returnTo}&${p}`, { headers: { cookie: `${STATE_COOKIE}=${stateCookie}` } })
  }

  it('sets a session cookie and goes home when Steam confirms', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('is_valid:true\n')))
    const res = await callback(reply())
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(`${ORIGIN}/`)
    const cookie = res.headers.get('set-cookie')!
    expect(cookie).toContain(`${SESSION_COOKIE}=${STEAM_ID}.`)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('SameSite=Lax')
  })

  it('sets no cookie when the state cookie does not match (login CSRF)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('is_valid:true\n')))
    const res = await callback(reply('someone-elses-state'))
    expect(res.headers.get('location')).toBe(`${ORIGIN}/?login=failed`)
    expect(res.headers.get('set-cookie') ?? '').not.toContain(`${SESSION_COOKIE}=7656`)
  })

  it('sets no cookie when Steam does not confirm', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('is_valid:false\n')))
    const res = await callback(reply())
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(`${ORIGIN}/?login=failed`)
    expect(res.headers.get('set-cookie') ?? '').not.toContain(`${SESSION_COOKIE}=7656`)
  })

  it('fails closed when SESSION_SECRET is missing', async () => {
    vi.stubEnv('SESSION_SECRET', '')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('is_valid:true\n')))
    const res = await callback(reply())
    expect(res.status).toBe(500)
    expect(res.headers.get('set-cookie')).toBeNull()
  })
})

describe('GET /api/auth/logout', () => {
  it('clears the cookie and goes home', async () => {
    const res = await logout(new Request(`${ORIGIN}/api/auth/logout`))
    expect(res.status).toBe(302)
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
  })
})

describe('GET /api/me', () => {
  it('is 401 without a session', async () => {
    const res = await me(new Request(`${ORIGIN}/api/me`))
    expect(res.status).toBe(401)
  })

  it('returns the signed-in user with name and avatar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          response: { players: [{ steamid: STEAM_ID, personaname: 'Snark', avatarmedium: 'https://a/s.jpg' }] },
        }),
      ),
    )
    const res = await me(signedIn('/api/me'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      steamId: STEAM_ID,
      accountId: 64127936,
      name: 'Snark',
      avatar: 'https://a/s.jpg',
    })
  })

  it('still returns the ids when Steam is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    const res = await me(signedIn('/api/me'))
    expect(await res.json()).toEqual({ steamId: STEAM_ID, accountId: 64127936, name: null, avatar: null })
  })
})

describe('GET /api/friends', () => {
  it('is 401 without a session', async () => {
    const res = await friends(new Request(`${ORIGIN}/api/friends`))
    expect(res.status).toBe(401)
  })

  it('is 503 when STEAM_API_KEY is not set', async () => {
    vi.stubEnv('STEAM_API_KEY', '')
    const res = await friends(signedIn('/api/friends'))
    expect(res.status).toBe(503)
  })

  it('says the list is private when Steam answers 401', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 401 })))
    const res = await friends(signedIn('/api/friends'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'private' })
  })
})
