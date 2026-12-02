import { describe, expect, it } from 'vitest'
import { statAt } from './matchTime'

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
