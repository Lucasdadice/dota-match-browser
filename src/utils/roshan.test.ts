import { describe, expect, it } from 'vitest'
import { respawnWindow, roshanAt, type RoshanRow } from './roshan'

describe('respawnWindow', () => {
  it('is 8–11 minutes after every death before 7.42', () => {
    expect(respawnWindow(1, 60)).toEqual({ min: 480, max: 660 })
    expect(respawnWindow(4, 60)).toEqual({ min: 480, max: 660 })
  })

  it('drops a minute per death from 7.42, down to 5–8', () => {
    expect([1, 2, 3, 4, 5, 9].map((n) => respawnWindow(n, 61).min)).toEqual([480, 420, 360, 300, 300, 300])
    expect(respawnWindow(2, 61).max).toBe(600)
    expect(respawnWindow(7, 61)).toEqual({ min: 300, max: 480 })
  })

  it('uses the newest rule when the patch is unknown', () => {
    expect(respawnWindow(2, undefined)).toEqual({ min: 420, max: 600 })
  })
})

describe('roshanAt', () => {
  const rows: RoshanRow[] = [[0, 100, 150, 1], [900, 101, 151, 0], [1400, 160, 95, 1], [2000, 160, 95, 0]]

  it('is alive at his last position while alive', () => {
    expect(roshanAt(rows, 500, 61, 22)).toEqual({ x: 100, y: 150, alive: true })
  })

  it('counts deaths for the window', () => {
    expect(roshanAt(rows, 950, 61, 22)).toEqual({ x: 101, y: 151, alive: false, window: { minAt: 1380, maxAt: 1560 } })
    expect(roshanAt(rows, 2001, 61, 22)).toMatchObject({ window: { minAt: 2420, maxAt: 2600 } })
  })

  it('does not count a walk between pits as a death', () => {
    const walking: RoshanRow[] = [[0, 100, 150, 1], [300, 120, 130, 1], [900, 150, 106, 0]]
    expect(roshanAt(walking, 900, 61, 22)).toMatchObject({ window: { minAt: 1380, maxAt: 1560 } })
  })

  it('has no window in Turbo', () => {
    expect(roshanAt(rows, 950, 61, 23)).toMatchObject({ alive: false, window: null })
  })

  it('is null without rows or before the first', () => {
    expect(roshanAt(undefined, 10, 61, 22)).toBeNull()
    expect(roshanAt([[5, 1, 1, 1]], 4, 61, 22)).toBeNull()
  })
})
