import { describe, expect, it } from 'vitest'
import { wardsAt, type Ward } from './wards'

describe('wardsAt', () => {
  const a: Ward = { type: 'observer', team: 2, x: 90, y: 140, placedAt: 0, goneAt: 360 }
  const b: Ward = { type: 'sentry', team: 3, x: 150, y: 110, placedAt: 100, goneAt: null }

  it('lists the wards standing at the second', () => {
    expect(wardsAt([a, b], 0)).toEqual([a])
    expect(wardsAt([a, b], 359)).toEqual([a, b])
    expect(wardsAt([a, b], 360)).toEqual([b])
  })

  it('is empty without data', () => {
    expect(wardsAt(undefined, 10)).toEqual([])
  })
})
