import { describe, expect, it } from 'vitest'
import { campCountAt, campColor, laneCreepsAt, type LaneCreepRow } from './creeps'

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

describe('laneCreepsAt', () => {
  const rows: LaneCreepRow[] = [
    [0, [], []],
    [1, [10, 20], [30, 40, 50, 60]],
    [3, [11, 21], []],
  ]

  it('returns the row of that second, or the last one before it', () => {
    expect(laneCreepsAt(rows, 1)).toBe(rows[1])
    expect(laneCreepsAt(rows, 1.6)).toBe(rows[1])
    expect(laneCreepsAt(rows, 2)).toBe(rows[1])
    expect(laneCreepsAt(rows, 3)).toBe(rows[2])
    expect(laneCreepsAt(rows, 99)).toBe(rows[2])
  })

  it('is null without data or before the first row', () => {
    expect(laneCreepsAt(undefined, 1)).toBeNull()
    expect(laneCreepsAt([], 1)).toBeNull()
    expect(laneCreepsAt([[5, [], []]], 1)).toBeNull()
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
