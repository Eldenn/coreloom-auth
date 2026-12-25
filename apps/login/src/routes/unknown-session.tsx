import { createFileRoute } from '@tanstack/react-router'
import { MessageCard } from '@/components/message-card'
import { useAppI18n } from '@/lib/app-i18n'

export const Route = createFileRoute('/unknown-session')({ component: UnknownSession })

function UnknownSession() {
  const { session } = useAppI18n().messages
  return <MessageCard title={session.title} description={session.description} />
}
