import { describe, expect, it } from 'vitest'
import { savedAccountId } from '../../src/utils/accountId.js'

function storage(value: string | null) {
  return { getItem: (key: string) => (key === 'dotaAccountId' ? value : null) }
}

describe('savedAccountId', () => {
  it('is empty when nothing is saved, so no account loads by default', () => {
    expect(savedAccountId(storage(null))).toBe('')
  })

  it('returns the saved account ID', () => {
    expect(savedAccountId(storage('12345'))).toBe('12345')
  })
})
