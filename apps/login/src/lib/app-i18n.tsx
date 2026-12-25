import { createContext, type ReactNode, use, useLayoutEffect, useState } from 'react'
import { CoreloomI18nProvider } from '@/lib/i18n'
import { initialLocale, storeLocale } from '@/lib/locale'
import { type Locale, MESSAGES, type Messages } from '@/messages'

type AppI18n = { locale: Locale; messages: Messages; switchLocale: () => void }

const AppI18nContext = createContext<AppI18n>({
  locale: 'en',
  messages: MESSAGES.en,
  switchLocale: () => {},
})

/** Gives the page's language to our texts, to Coreloom UI's and to the document. */
export function AppI18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(() =>
    initialLocale(window.location.search, navigator.languages),
  )
  const messages = MESSAGES[locale]

  // The requests to Logto read `lang`: it must be right before anything can be submitted.
  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.title = messages.pageTitle
  }, [locale, messages])

  const switchLocale = () => {
    const next = locale === 'en' ? 'fr' : 'en'
    storeLocale(next)
    setLocale(next)
  }

  return (
    <AppI18nContext value={{ locale, messages, switchLocale }}>
      <CoreloomI18nProvider locale={locale} messages={messages.kit}>
        {children}
      </CoreloomI18nProvider>
    </AppI18nContext>
  )
}

export function useAppI18n(): AppI18n {
  return use(AppI18nContext)
}
