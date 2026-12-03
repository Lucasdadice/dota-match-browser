import { describe, expect, it } from 'vitest'
import { campCountAt, campColor, laneCreepsBetween, type LaneCreepRow } from './creeps'

// The medium camp at x 121, y 166 of match 9114625019 (trimmed).
const alive: Array<[number, number]> = [
  [0, 0],
  [52, 3],
  [787, 2],
  [789, 1],
  [792, 0],
  [832, 3],
]

describe('campCountAt', () => {
  it('is the count of the last row at or before the second', () => {
    expect(campCountAt(alive, 0)).toBe(0)
    expect(campCountAt(alive, 51)).toBe(0)
    expect(campCountAt(alive, 52)).toBe(3)
    expect(campCountAt(alive, 600)).toBe(3)
    expect(campCountAt(alive, 788.5)).toBe(2)
    expect(campCountAt(alive, 792)).toBe(0)
    expect(campCountAt(alive, 831)).toBe(0)
    expect(campCountAt(alive, 832)).toBe(3)
  })

  it('holds the last row past the end', () => {
    expect(campCountAt(alive, 5000)).toBe(3)
  })

  it('is 0 before the first row or without rows', () => {
    expect(campCountAt([[10, 4]], 5)).toBe(0)
    expect(campCountAt([], 5)).toBe(0)
  })
})

describe('campColor', () => {
  it('is green, orange, red by size and grey once cleared', () => {
    expect(campColor('small', 2)).toBe('#22c55e')
    expect(campColor('medium', 1)).toBe('#f97316')
    expect(campColor('large', 4)).toBe('#ef4444')
    expect(campColor('ancient', 3)).toBe('#ef4444')
    expect(campColor('ancient', 0)).toBe('#6b7280')
  })
})

describe('laneCreepsBetween', () => {
  const rows: LaneCreepRow[] = [
    [0, [10, 20, 50, 50], [100, 100]],
    // The creep at 50,50 died and a new one spawned at 90,90; the list order changed too.
    [1, [90, 90, 12, 22], [100, 104]],
    [2, [91, 91], []],
  ]

  it('is the exact row at a whole second', () => {
    expect(laneCreepsBetween(rows, 0)).toEqual([[10, 20, 50, 50], [100, 100]])
    expect(laneCreepsBetween(rows, 1)).toEqual([[90, 90, 12, 22], [100, 104]])
  })

  it('moves each creep toward its nearest partner in the next second, whatever the list order', () => {
    const [radiant, dire] = laneCreepsBetween(rows, 0.5)!
    // 10,20 -> 12,22 halfway; 50,50 has no partner within reach, so it stays until it is gone.
    expect(radiant).toEqual([11, 21, 50, 50])
    expect(dire).toEqual([100, 102])
  })

  it('holds the last row past the end, and is null without data or before the first row', () => {
    expect(laneCreepsBetween(rows, 2.5)).toEqual([[91, 91], []])
    expect(laneCreepsBetween(undefined, 1)).toBeNull()
    expect(laneCreepsBetween([[5, [], []]], 1)).toBeNull()
  })
})
