import type { Locale } from '@/messages'

const STORAGE_KEY = 'locale'

function supported(tag: string | null | undefined): Locale | undefined {
  const language = tag?.toLowerCase().split('-')[0]
  return language === 'en' || language === 'fr' ? language : undefined
}

function storedLocale(): Locale | undefined {
  try {
    return supported(localStorage.getItem(STORAGE_KEY))
  } catch {
    // Storage can be blocked: the choice then lasts as long as the page.
    return undefined
  }
}

export function storeLocale(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // Same as above.
  }
}

/** The person's own choice, then the one the service asks for, then the browser's. */
export function initialLocale(search: string, browser: readonly string[]): Locale {
  const asked = new URLSearchParams(search).get('ui_locales')?.split(' ') ?? []
  const candidates = [storedLocale(), ...asked.map(supported), ...browser.map(supported)]
  return candidates.find((locale) => locale !== undefined) ?? 'en'
}
