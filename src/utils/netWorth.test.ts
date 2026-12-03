import { describe, expect, it } from 'vitest'
import { netWorthAt, netWorthRanking } from './netWorth'

const player = (slot: number, series: number[] | undefined, final: number) => ({
  player_slot: slot,
  networth_t: series,
  gold_t: undefined,
  net_worth: final,
})

describe('netWorthAt', () => {
  it('interpolates between minute marks', () => {
    expect(netWorthAt(player(0, [0, 600, 1200], 2000), 90, 300)).toBe(900)
  })

  it('falls back to gold_t without networth_t', () => {
    expect(netWorthAt({ player_slot: 0, gold_t: [0, 100], net_worth: 500 }, 60, 300)).toBe(100)
  })

  it('is the final net worth at or past the end of the match', () => {
    expect(netWorthAt(player(0, [0, 600, 1200], 2000), 300, 300)).toBe(2000)
  })

  it('is the final net worth for an unparsed match', () => {
    expect(netWorthAt(player(0, undefined, 2000), 60, 300)).toBe(2000)
  })
})

describe('netWorthRanking', () => {
  it('sorts players richest first at the time', () => {
    const rows = netWorthRanking([player(0, [0, 100], 0), player(128, [0, 300], 0), player(1, [0, 200], 0)], 60, 300)
    expect(rows).toEqual([
      { slot: 128, netWorth: 300 },
      { slot: 1, netWorth: 200 },
      { slot: 0, netWorth: 100 },
    ])
  })

  it('keeps slot order on ties', () => {
    const rows = netWorthRanking([player(128, [0, 100], 0), player(0, [0, 100], 0)], 60, 300)
    expect(rows.map((r) => r.slot)).toEqual([0, 128])
  })
})
