import { type ReactNode, useState } from 'react'
import { ForgotPasswordForm } from '@/components/password-reset-form'
import { Button } from '@/components/ui/button'
import { VerifyForm } from '@/components/verify-form'
import { useAppI18n } from '@/lib/app-i18n'
import { CoreloomI18nProvider, useCoreloomI18n } from '@/lib/i18n'
import { useAttempt } from '@/lib/use-attempt'
import { type CodePurpose, sendCode } from '@/logto/experience'

/** Asks for an email, then for the code sent to it. Both ways to choose a password start here. */
export function EmailCodeSteps({
  purpose,
  title,
  description,
  codeSent,
  defaultEmail,
  onCode,
}: {
  purpose: CodePurpose
  title?: ReactNode
  description: string
  /** Replaces "We sent a code to…" when that would tell whether the account exists. */
  codeSent?: string
  defaultEmail?: string | undefined
  onCode: (email: string, sentId: string, code: string) => Promise<void>
}) {
  const { messages } = useAppI18n()
  const kit = useCoreloomI18n()
  const { attempt, error } = useAttempt()
  const [sent, setSent] = useState<{ email: string; id: string }>()
  const [email, setEmail] = useState(defaultEmail)

  const send = (to: string) =>
    attempt(async () => {
      setEmail(to)
      setSent({ email: to, id: await sendCode(purpose, to) })
    })

  if (!sent) {
    return (
      <ForgotPasswordForm
        title={title}
        description={description}
        defaultEmail={email}
        error={error}
        signInHref="/sign-in"
        onSubmit={async (to) => {
          await send(to)
          // Its own confirmation speaks of a link: the code screen replaces it.
          return false
        }}
      />
    )
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <CoreloomI18nProvider
        locale={kit.locale}
        messages={codeSent ? { auth: { verify: { sent: codeSent } } } : messages.kit}
      >
        <VerifyForm
          className="w-full"
          destination={codeSent ? undefined : sent.email}
          error={error}
          onSubmit={(code) => attempt(() => onCode(sent.email, sent.id, code))}
          onResend={() => void send(sent.email)}
        />
      </CoreloomI18nProvider>
      <Button type="button" variant="ghost" size="sm" onClick={() => setSent(undefined)}>
        {kit.messages.auth.forgot.otherEmail}
      </Button>
    </div>
  )
}
