import { describe, expect, it } from 'vitest'
import { deathAt, FOUNTAIN } from './death'

// Lone Druid, match 9114625019: dies at 556, respawns at 584
const health: Array<[number, number, number]> = [
  [554, 60, 960], [555, 10, 960], [556, 0, 960], [570, 0, 960], [583, 0, 960], [584, 960, 960], [600, 900, 960],
]

describe('deathAt', () => {
  it('is alive while health is above 0', () => {
    expect(deathAt(health, 555)).toBeNull()
    expect(deathAt(health, 584)).toBeNull()
  })

  it('is dead from the second health hits 0, with the seconds left until respawn', () => {
    expect(deathAt(health, 556)).toEqual({ respawnIn: 28 })
    expect(deathAt(health, 575)).toEqual({ respawnIn: 9 })
    expect(deathAt(health, 583)).toEqual({ respawnIn: 1 })
  })

  it('has no respawn time when the hero is still dead at the end of the data', () => {
    expect(deathAt([[10, 500, 500], [20, 0, 500]], 30)).toEqual({ respawnIn: null })
  })

  it('is alive without health data', () => {
    expect(deathAt(undefined, 556)).toBeNull()
  })
})

describe('FOUNTAIN', () => {
  it('sits in each team’s corner, where respawned heroes appear', () => {
    expect(FOUNTAIN.radiant).toEqual([73, 80])
    expect(FOUNTAIN.dire).toEqual([181, 172])
  })
})
