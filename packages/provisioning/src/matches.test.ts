import { describe, expect, it } from 'vitest'
import { matches } from './matches.ts'

describe('matches', () => {
  it('ignores the fields only Logto knows', () => {
    expect(matches({ a: 1, extra: true, deep: { b: 2, c: 3 } }, { a: 1, deep: { b: 2 } })).toBe(
      true,
    )
  })

  it('refuses an extra entry in a list', () => {
    expect(matches(['https://a.test', 'https://evil.test'], ['https://a.test'])).toBe(false)
    expect(matches([], [])).toBe(true)
  })

  it('tells a missing or different value', () => {
    expect(matches({}, { a: false })).toBe(false)
    expect(matches(null, { a: 1 })).toBe(false)
    expect(matches({ a: '1' }, { a: 1 })).toBe(false)
  })
})
