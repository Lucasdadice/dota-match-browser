import { describe, expect, it } from 'vitest'
import { tpAt, tpSweep, tpTitle, type TpRow } from './tp'

// Keeper of the Light's rows from the parser, match 9060754588, 0 to 9:59
const rows: TpRow[] = [
  [0, 1, 0], [302, 2, 302], [327, 2, 407], [330, 1, 407], [412, 1, 491], [415, 0, 415],
  [475, 1, 491], [496, 1, 575], [499, 0, 499], [529, 1, 575], [597, 2, 597],
]

describe('tpAt', () => {
  it('is null with no rows or before the first', () => {
    expect(tpAt(undefined, 100)).toBeNull()
    expect(tpAt([[5, 1, 5]], 2)).toBeNull()
  })

  it('counts the cooldown down from the row it is in', () => {
    expect(tpAt(rows, 327)).toEqual({ charges: 2, cooldownLeft: 80 })
    expect(tpAt(rows, 370)).toEqual({ charges: 1, cooldownLeft: 37 })
  })

  it('is ready once the end has passed', () => {
    expect(tpAt(rows, 410)).toEqual({ charges: 1, cooldownLeft: 0 })
  })

  it('gives 0 charges while the slot is empty', () => {
    expect(tpAt(rows, 450)).toEqual({ charges: 0, cooldownLeft: 0 })
  })

  it('carries what is left onto a scroll bought mid-cooldown', () => {
    expect(tpAt(rows, 529)).toEqual({ charges: 1, cooldownLeft: 46 })
  })
})

describe('tpSweep', () => {
  it('is the share of the 80 s cooldown still left', () => {
    expect(tpSweep(40)).toBe(0.5)
    expect(tpSweep(0)).toBe(0)
  })

  it('is full for a cooldown longer than 80 s', () => {
    expect(tpSweep(100)).toBe(1)
  })
})

describe('tpTitle', () => {
  it('names the scroll, its charges and the seconds left', () => {
    expect(tpTitle({ charges: 2, cooldownLeft: 36.2 }, 'Town Portal Scroll')).toBe('Town Portal Scroll ×2, 37 s left')
    expect(tpTitle({ charges: 1, cooldownLeft: 0 }, 'Town Portal Scroll')).toBe('Town Portal Scroll, ready')
  })

  it('says when there is none', () => {
    expect(tpTitle({ charges: 0, cooldownLeft: 0 }, 'Town Portal Scroll')).toBe('No TP scroll')
  })
})
