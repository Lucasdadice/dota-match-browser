import { describe, expect, it } from 'vitest'
import {
  advance, clampToStart, DEFAULT_SPEED, isLoadedAt, loadedFraction, NOT_LOADED, PLAYBACK_SPEEDS, playFrom, onLiveTurnedOn,
  timelineStart,
} from './playback'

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
    expect(playFrom(2400, 2400, 0)).toBe(0)
  })

  it('carries on from where the slider is otherwise', () => {
    expect(playFrom(0, 2400, 0)).toBe(0)
    expect(playFrom(600, 2400, 0)).toBe(600)
  })
})

describe('while the match loads', () => {
  it('holds playback at the last loaded second, without ending it', () => {
    expect(advance(28, 1000, 8, 2400, 29)).toEqual({ sec: 29, ended: false })
    expect(advance(0, 1000, 8, 2400, NOT_LOADED)).toEqual({ sec: 0, ended: false })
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
    expect(loadedFraction(1200, 2400, 0)).toBe(0.5)
    expect(loadedFraction(4072, 2845, 0)).toBe(1)
    expect(loadedFraction(NOT_LOADED, 2400, 0)).toBe(0)
    expect(loadedFraction(undefined, 2400, 0)).toBe(1)
  })
})

describe('onLiveTurnedOn', () => {
  it('plays an untouched slider from 0:00 at once', () => {
    expect(onLiveTurnedOn(2400, false, 0)).toEqual({ sec: 0, play: true })
  })

  it('leaves a moved slider where it is, without playing', () => {
    expect(onLiveTurnedOn(600, true, 0)).toEqual({ sec: 600, play: false })
  })
})

describe('pre-game', () => {
  type Row = [number, number, number]
  const loaded = (heroesFrom: number, creepsFrom?: number) => ({
    players: [{ playerId: 0, heroName: 'x', positions: [[heroesFrom, 1, 2], [heroesFrom + 1, 1, 2]] as Row[] }],
    laneCreeps: creepsFrom === undefined ? undefined : [[creepsFrom, [], []] as [number, number[], number[]]],
  })

  it('starts the timeline at 0 with live positions off', () => {
    expect(timelineStart(loaded(-90), false, false)).toBe(0)
  })

  it('starts it at the first second loaded', () => {
    expect(timelineStart(loaded(-90), true, false)).toBe(-90)
    expect(timelineStart(loaded(-60), true, false)).toBe(-60)
    expect(timelineStart(loaded(0), true, false)).toBe(0) // an older parse
  })

  it('counts lane creeps too: heroes appear a second after pre-game starts', () => {
    expect(timelineStart(loaded(-89, -90), true, false)).toBe(-90)
  })

  it('waits at -1:30 while nothing is loaded yet', () => {
    expect(timelineStart(undefined, true, true)).toBe(-90)
    expect(timelineStart({ players: [] }, true, true)).toBe(-90)
  })

  it('starts at 0 when nothing loads: the replay expired or the parse failed', () => {
    expect(timelineStart(undefined, true, false)).toBe(0)
    expect(timelineStart({ players: [] }, true, false)).toBe(0)
  })

  it('plays on from the start when the data starts later than the slider waited', () => {
    // Waiting at -1:30, then the data starts at -60: playback carries on from -60, not -89
    expect(advance(-90, 1000, 8, 2400, -30, -60)).toEqual({ sec: -52, ended: false })
    expect(advance(-90, 1000, 8, 2400, NOT_LOADED, -60)).toEqual({ sec: -60, ended: false })
  })

  it('moves a slider waiting before the data up to it', () => {
    expect(clampToStart(-90, -60)).toBe(-60)
    expect(clampToStart(100, -90)).toBe(100)
  })

  it('plays from the start when at the end, and turns live on there', () => {
    expect(playFrom(1288, 1288, -90)).toBe(-90)
    expect(onLiveTurnedOn(1288, false, -90)).toEqual({ sec: -90, play: true })
  })

  it('measures the loading bar from the start', () => {
    expect(loadedFraction(-90 + 689, 1288, -90)).toBeCloseTo(0.5)
    expect(loadedFraction(NOT_LOADED, 1288, -90)).toBe(0)
  })

  it('takes second -1 as a real second, not as nothing loaded', () => {
    expect(isLoadedAt(NOT_LOADED, -1)).toBe(false)
    expect(isLoadedAt(-1, -1)).toBe(true)
  })
})
