import { describe, expect, it } from 'vitest'
import { columnsMax, netWorthColumns } from './netWorth'

describe('netWorthColumns', () => {
  it('stacks each minute in player order', () => {
    expect(netWorthColumns([[0, 100, 200], [0, 50, 80]])).toEqual([[0, 0], [100, 50], [200, 80]])
  })

  it('holds a short series at its last value', () => {
    const cols = netWorthColumns([[0, 100, 200], [0, 50]])
    expect(cols?.[2]).toEqual([200, 50])
  })

  it('counts a missing series as 0', () => {
    expect(netWorthColumns([[0, 100], undefined])).toEqual([[0, 0], [100, 0]])
  })

  it('returns null with no data', () => {
    expect(netWorthColumns([undefined, []])).toBeNull()
  })
})

describe('columnsMax', () => {
  it('is the highest column total', () => {
    expect(columnsMax([[0, 0], [100, 50], [200, 80]])).toBe(280)
  })

  it('is 0 without columns', () => {
    expect(columnsMax(null)).toBe(0)
  })
})
