import { describe, expect, it } from 'vitest'
import { itemsBoughtBy, statAt } from './matchTime'

describe('statAt', () => {
  it('returns the value at the given minute', () => {
    expect(statAt([100, 200, 300], 1)).toBe(200)
  })

  it('clamps to the last entry past the end of the series', () => {
    expect(statAt([100, 200], 9)).toBe(200)
  })

  it('returns null when the series is missing', () => {
    expect(statAt(undefined, 3)).toBeNull()
  })

  it('returns null when the series is empty', () => {
    expect(statAt([], 0)).toBeNull()
  })
})

describe('itemsBoughtBy', () => {
  const log = [
    { time: -60, key: 'tango' },
    { time: 10, key: 'tpscroll' },
    { time: 300, key: 'boots' },
    { time: 900, key: 'blink' },
  ]

  it('keeps non-consumables bought at or before the time', () => {
    expect(itemsBoughtBy(log, 300).map((p) => p.key)).toEqual(['tango', 'boots'])
  })

  it('keeps only the last `limit` purchases', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ time: i, key: `item${i}` }))
    const got = itemsBoughtBy(many, 100)
    expect(got).toHaveLength(10)
    expect(got[0].key).toBe('item2')
  })

  it('returns an empty list when there is no purchase log', () => {
    expect(itemsBoughtBy(undefined, 100)).toEqual([])
  })
})
