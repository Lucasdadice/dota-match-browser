import { describe, expect, it } from 'vitest'
import { readCookie, readSession, signSession } from '../../api/_lib/session.js'

const SECRET = 'test-secret-0123456789abcdef'
const STEAM_ID = '76561198024393664'
const NOW = Date.UTC(2026, 11, 2)

describe('session cookie', () => {
  it('reads back the SteamID it signed', () => {
    const value = signSession(STEAM_ID, SECRET, NOW)
    expect(readSession(value, SECRET, NOW)).toBe(STEAM_ID)
  })

  it('rejects a value signed with another secret', () => {
    const value = signSession(STEAM_ID, 'another-secret-0123456789', NOW)
    expect(readSession(value, SECRET, NOW)).toBeNull()
  })

  it('rejects a value whose SteamID was changed', () => {
    const value = signSession(STEAM_ID, SECRET, NOW)
    const tampered = value.replace(STEAM_ID, '76561198046980128')
    expect(readSession(tampered, SECRET, NOW)).toBeNull()
  })

  it('rejects an expired value', () => {
    const value = signSession(STEAM_ID, SECRET, NOW)
    const later = NOW + 31 * 24 * 60 * 60 * 1000
    expect(readSession(value, SECRET, later)).toBeNull()
  })

  it('rejects garbage', () => {
    expect(readSession('', SECRET, NOW)).toBeNull()
    expect(readSession('a.b', SECRET, NOW)).toBeNull()
    expect(readSession('a.b.c.d', SECRET, NOW)).toBeNull()
  })
})

describe('readCookie', () => {
  it('finds one cookie among several', () => {
    const req = new Request('https://x.test/', { headers: { cookie: 'a=1; dmb_session=abc.def; b=2' } })
    expect(readCookie(req, 'dmb_session')).toBe('abc.def')
    expect(readCookie(req, 'missing')).toBeNull()
  })
})
