import { describe, expect, it } from 'vitest'
import { interpolateAt, levelFromXp, sampleAt } from './progress'

// OpenDota /constants/xp_level (first entries): XP needed to reach level n+1
const XP_TABLE = [0, 240, 640, 1160, 1760, 2440]

describe('interpolateAt', () => {
  it('returns the minute value on a minute mark', () => {
    expect(interpolateAt([0, 600, 1200], 60)).toBe(600)
  })

  it('smooths linearly between minute marks', () => {
    expect(interpolateAt([0, 600, 1200], 90)).toBe(900)
  })

  it('holds the last value past the end and the first before the start', () => {
    expect(interpolateAt([0, 600, 1200], 500)).toBe(1200)
    expect(interpolateAt([100, 600], -30)).toBe(100)
  })

  it('returns null without data', () => {
    expect(interpolateAt(undefined, 10)).toBeNull()
    expect(interpolateAt([], 10)).toBeNull()
  })
})

describe('levelFromXp', () => {
  it('finds the level and the progress toward the next one', () => {
    expect(levelFromXp(440, XP_TABLE)).toEqual({ level: 2, progress: 0.5 })
  })

  it('is level 1 with no XP', () => {
    expect(levelFromXp(0, XP_TABLE)).toEqual({ level: 1, progress: 0 })
  })

  it('reaching a threshold exactly starts the next level', () => {
    expect(levelFromXp(640, XP_TABLE)).toEqual({ level: 3, progress: 0 })
  })

  it('is full at the top of the table', () => {
    expect(levelFromXp(99999, XP_TABLE)).toEqual({ level: 6, progress: 1 })
  })
})

describe('sampleAt', () => {
  const stats: Array<[number, number, number, number]> = [
    [0, 1, 0, 600],
    [1, 1, 20, 610],
    [4, 2, 260, 100],
  ]

  it('returns the latest sample at or before the time', () => {
    expect(sampleAt(stats, 3)).toEqual([1, 1, 20, 610])
    expect(sampleAt(stats, 4.5)).toEqual([4, 2, 260, 100])
  })

  it('returns null before the first sample or without data', () => {
    expect(sampleAt(stats, -1)).toBeNull()
    expect(sampleAt(undefined, 3)).toBeNull()
  })
})
