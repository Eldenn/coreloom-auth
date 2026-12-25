import { afterEach, describe, expect, it, vi } from 'vitest'
import { initialLocale } from './locale'

afterEach(() => vi.unstubAllGlobals())

describe('initialLocale', () => {
  it('prefers the stored choice, then the service, then the browser', () => {
    expect(initialLocale('', ['de-DE', 'fr-FR', 'en'])).toBe('fr')
    expect(initialLocale('?ui_locales=es+en-GB', ['fr'])).toBe('en')
    vi.stubGlobal('localStorage', { getItem: () => 'fr' })
    expect(initialLocale('?ui_locales=en', ['en'])).toBe('fr')
  })

  it('falls back to English', () => {
    expect(initialLocale('', ['de'])).toBe('en')
  })
})
