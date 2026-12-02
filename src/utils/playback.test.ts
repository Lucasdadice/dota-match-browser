import { describe, expect, it } from 'vitest'
import { advance, DEFAULT_SPEED, PLAYBACK_SPEEDS, playFrom } from './playback'

describe('playback speeds', () => {
  it('offers 1x, 2x, 4x, 8x and 16x, with 8x by default', () => {
    expect(PLAYBACK_SPEEDS).toEqual([1, 2, 4, 8, 16])
    expect(DEFAULT_SPEED).toBe(8)
  })
})

describe('advance', () => {
  it('moves speed game seconds per real second', () => {
    expect(advance(0, 1000, 8, 2400)).toEqual({ sec: 8, ended: false })
    expect(advance(100, 500, 16, 2400)).toEqual({ sec: 108, ended: false })
    expect(advance(10, 1000, 1, 2400)).toEqual({ sec: 11, ended: false })
  })

  it('keeps fractions of a second between frames', () => {
    expect(advance(0, 16, 8, 2400).sec).toBeCloseTo(0.128)
  })

  it('stops at the end of the match', () => {
    expect(advance(2398, 1000, 8, 2400)).toEqual({ sec: 2400, ended: true })
    expect(advance(2400, 16, 8, 2400)).toEqual({ sec: 2400, ended: true })
  })
})

describe('playFrom', () => {
  it('starts from the beginning when the slider is at the end', () => {
    expect(playFrom(2400, 2400)).toBe(0)
  })

  it('carries on from where the slider is otherwise', () => {
    expect(playFrom(0, 2400)).toBe(0)
    expect(playFrom(600, 2400)).toBe(600)
  })
})
