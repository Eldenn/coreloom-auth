import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AuthLayout } from '@/components/auth-layout'
import { Brand } from '@/components/brand'
import { MessageCard } from '@/components/message-card'
import { RouterLink } from '@/components/router-link'
import { Button } from '@/components/ui/button'
import { AppI18nProvider, useAppI18n } from '@/lib/app-i18n'
import { CoreloomLinkProvider } from '@/lib/link'

function LanguageButton() {
  const { locale, messages, switchLocale } = useAppI18n()
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      lang={locale === 'en' ? 'fr' : 'en'}
      onClick={switchLocale}
    >
      {messages.language}
    </Button>
  )
}

function Root() {
  return (
    <AppI18nProvider>
      <CoreloomLinkProvider component={RouterLink}>
        <main>
          <AuthLayout brand={<Brand />} footer={<LanguageButton />}>
            <Outlet />
          </AuthLayout>
        </main>
      </CoreloomLinkProvider>
    </AppI18nProvider>
  )
}

function NotFound() {
  const { notFound } = useAppI18n().messages
  return <MessageCard title={notFound.title} description={notFound.description} />
}

export const Route = createRootRoute({ component: Root, notFoundComponent: NotFound })
