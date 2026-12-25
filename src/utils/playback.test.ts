import { describe, expect, it } from 'vitest'
import { advance, DEFAULT_SPEED, isLoadedAt, loadedFraction, PLAYBACK_SPEEDS, playFrom, onLiveTurnedOn } from './playback'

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

describe('while the match loads', () => {
  it('holds playback at the last loaded second, without ending it', () => {
    expect(advance(28, 1000, 8, 2400, 29)).toEqual({ sec: 29, ended: false })
    expect(advance(0, 1000, 8, 2400, -1)).toEqual({ sec: 0, ended: false })
  })

  it('waits where the slider is when that is past the loaded part', () => {
    expect(advance(600, 1000, 8, 2400, 29)).toEqual({ sec: 600, ended: false })
  })

  it('still ends when more is loaded than the slider covers', () => {
    expect(advance(2398, 1000, 8, 2400, 4072)).toEqual({ sec: 2400, ended: true })
  })

  it('knows which seconds are loaded', () => {
    expect(isLoadedAt(29, 29)).toBe(true)
    expect(isLoadedAt(29, 30)).toBe(false)
    expect(isLoadedAt(undefined, 30)).toBe(true)
  })

  it('gives the loaded share of the slider, at most all of it', () => {
    expect(loadedFraction(1200, 2400)).toBe(0.5)
    expect(loadedFraction(4072, 2845)).toBe(1)
    expect(loadedFraction(-1, 2400)).toBe(0)
    expect(loadedFraction(undefined, 2400)).toBe(1)
  })
})

describe('onLiveTurnedOn', () => {
  it('plays an untouched slider from 0:00 at once', () => {
    expect(onLiveTurnedOn(2400, false)).toEqual({ sec: 0, play: true })
  })

  it('leaves a moved slider where it is, without playing', () => {
    expect(onLiveTurnedOn(600, true)).toEqual({ sec: 600, play: false })
  })
})
