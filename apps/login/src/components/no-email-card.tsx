import { MessageCard } from '@/components/message-card'
import { useAppI18n } from '@/lib/app-i18n'
import { AppLink } from '@/lib/link'

/** Instead of the screens that need a code sent by email, where none can be sent. */
export function NoEmailCard() {
  const { noEmail } = useAppI18n().messages
  return (
    <MessageCard title={noEmail.title} description={noEmail.description}>
      <AppLink
        href="/sign-in"
        className="text-center text-[13px] font-medium text-primary-text underline-offset-4 hover:underline"
      >
        {noEmail.back}
      </AppLink>
    </MessageCard>
  )
}
