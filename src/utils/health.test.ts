import { describe, expect, it } from 'vitest'
import { healthAt } from './health'

const samples: Array<[number, number, number]> = [
  [0, 600, 600],
  [1, 550, 600],
  [2, 0, 600],
  [5, 300, 700],
]

describe('healthAt', () => {
  it('returns the fraction of max health at that second', () => {
    expect(healthAt(samples, 1)).toBeCloseTo(550 / 600)
  })

  it('uses the latest sample at or before the time when seconds are missing', () => {
    expect(healthAt(samples, 4)).toBe(0)
    expect(healthAt(samples, 5.7)).toBeCloseTo(300 / 700)
  })

  it('holds the last sample past the end', () => {
    expect(healthAt(samples, 99)).toBeCloseTo(300 / 700)
  })

  it('returns null before the first sample or without data', () => {
    expect(healthAt(samples, -3)).toBeNull()
    expect(healthAt(undefined, 10)).toBeNull()
    expect(healthAt([], 10)).toBeNull()
  })

  it('clamps to 0..1 and treats a zero max as no data', () => {
    expect(healthAt([[0, 900, 600]], 0)).toBe(1)
    expect(healthAt([[0, 0, 0]], 0)).toBeNull()
  })
})
