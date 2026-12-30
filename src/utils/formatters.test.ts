import { describe, expect, it } from 'vitest'
import { formatTime } from './formatters'

describe('formatTime', () => {
  it('reads seconds from the horn', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(1288)).toBe('21:28')
  })

  it('reads pre-game with a minus sign', () => {
    expect(formatTime(-90)).toBe('-1:30')
    expect(formatTime(-5)).toBe('-0:05')
  })
})
