import { describe, expect, it } from 'vitest'
import { positionAt } from './positionAt'

describe('positionAt', () => {
  const rows: Array<[number, number, number]> = [[-90, 10, 20], [-89, 11, 21], [-88, 12, 22]]

  it('finds the row of a second below 0', () => {
    expect(positionAt(rows, -89)).toEqual([11, 21])
    expect(positionAt(rows, -88.5)).toEqual([11, 21])
  })

  it('holds the first and last rows outside them', () => {
    expect(positionAt(rows, -200)).toEqual([10, 20])
    expect(positionAt(rows, 500)).toEqual([12, 22])
  })

  it('has nothing without rows', () => {
    expect(positionAt([], 0)).toBeNull()
  })
})
