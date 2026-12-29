import { describe, expect, it } from 'vitest'
import { aegisAt } from './aegis'

describe('aegisAt', () => {
  it('counts down from 5:00 after pickup', () => {
    expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1000, 22)).toEqual({ playerId: 3, left: 205 })
  })

  it('ends when the Aegis is used early, never showing the time it had left', () => {
    expect(aegisAt([{ playerId: 3, from: 905, to: 1025 }], 1024, 22)).toEqual({ playerId: 3, left: 181 })
    expect(aegisAt([{ playerId: 3, from: 905, to: 1025 }], 1025, 22)).toBeNull()
  })

  it('reaches 0:00 and never goes below zero', () => {
    expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1204, 22)).toEqual({ playerId: 3, left: 1 })
    expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1205, 22)).toBeNull()
    expect(aegisAt([{ playerId: 3, from: 905, to: 1206 }], 1205.5, 22)).toBeNull()
  })

  it('is nothing before the pickup, between holdings, or without data', () => {
    const h = [{ playerId: 3, from: 905, to: 1100 }, { playerId: 7, from: 2000, to: null }]
    expect(aegisAt(h, 900, 22)).toBeNull()
    expect(aegisAt(h, 1500, 22)).toBeNull()
    expect(aegisAt(h, 2010, 22)).toEqual({ playerId: 7, left: 290 })
    expect(aegisAt(undefined, 1000, 22)).toBeNull()
  })

  it('is hidden in Turbo', () => {
    expect(aegisAt([{ playerId: 3, from: 905, to: null }], 1000, 23)).toBeNull()
  })
})
