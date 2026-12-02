import { describe, expect, it } from 'vitest'
import { kdaAt, openDotaOffset } from './kda'

// Lone Druid, match 9114625019 (real OpenDota logs)
const lonedruid = {
  kills: 6,
  deaths: 2,
  assists: 3,
  kills_log: [-19, 564, 1084, 1890, 2188, 2195].map((time) => ({ time, key: 'npc_dota_hero_x' })),
  deaths_log: [564, 1103].map((time) => ({ time, key: 'npc_dota_hero_x' })),
  assists_log: [996, 1036, 1365].map((time) => ({ time, key: 'npc_dota_hero_x' })),
}

describe('kdaAt', () => {
  it('counts kills, deaths and assists up to the time', () => {
    expect(kdaAt(lonedruid, 1000)).toEqual({ kills: 2, deaths: 1, assists: 1 })
  })

  it('counts an event at exactly the time', () => {
    expect(kdaAt(lonedruid, 564)).toEqual({ kills: 2, deaths: 1, assists: 0 })
  })

  it('matches the final totals at the end', () => {
    expect(kdaAt(lonedruid, 2207)).toEqual({ kills: 6, deaths: 2, assists: 3 })
  })

  it('falls back to the final totals when the logs are missing', () => {
    expect(kdaAt({ kills: 4, deaths: 1, assists: 7 }, 10)).toEqual({ kills: 4, deaths: 1, assists: 7 })
  })
})

describe('openDotaOffset', () => {
  // parser health [second, hp, max]: dies at 556 and 1095
  const health: Array<[number, number, number]> = [
    [554, 50, 960], [555, 10, 960], [556, 0, 960], [557, 0, 960], [584, 960, 960],
    [1094, 30, 1200], [1095, 0, 1200], [1141, 1200, 1200],
  ]

  it('measures how much later OpenDota times are than parser seconds', () => {
    expect(openDotaOffset([{ deathTimes: [564, 1103], health }])).toBe(8)
  })

  it('uses the median across players', () => {
    const other: Array<[number, number, number]> = [[100, 0, 500], [130, 500, 500], [700, 0, 500]]
    expect(openDotaOffset([
      { deathTimes: [564, 1103], health },
      { deathTimes: [107, 709], health: other },
    ])).toBe(8)
  })

  it('ignores deaths with no parser death nearby', () => {
    expect(openDotaOffset([{ deathTimes: [564, 1800], health }])).toBe(8)
  })

  it('is 0 without parser health', () => {
    expect(openDotaOffset([{ deathTimes: [564], health: undefined }])).toBe(0)
    expect(openDotaOffset([])).toBe(0)
  })
})
