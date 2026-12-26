import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { EmailCodeSteps } from '@/components/email-code-steps'
import { NewPasswordForm } from '@/components/new-password-form'
import { NoEmailCard } from '@/components/no-email-card'
import { useAppI18n } from '@/lib/app-i18n'
import { readLoginHint } from '@/lib/search'
import { useAttempt } from '@/lib/use-attempt'
import { confirmCode, finishReset, signIn } from '@/logto/experience'
import { leaveTo } from '@/logto/leave'
import { readOptions } from '@/logto/options'

export const Route = createFileRoute('/reset-password')({
  validateSearch: (search: Record<string, unknown>): { login_hint?: string | undefined } => ({
    login_hint: readLoginHint(search),
  }),
  loader: readOptions,
  component: ResetPasswordPage,
})

function ResetPasswordPage() {
  return Route.useLoaderData().emails ? <ResetPassword /> : <NoEmailCard />
}

function ResetPassword() {
  const { login_hint } = Route.useSearch()
  const navigate = useNavigate()
  const { reset } = useAppI18n().messages
  const { attempt, error } = useAttempt()
  const [email, setEmail] = useState<string>()

  if (email === undefined) {
    return (
      <EmailCodeSteps
        purpose="ForgotPassword"
        description={reset.description}
        codeSent={reset.codeSent}
        defaultEmail={login_hint}
        onCode={async (address, sentId, code) => {
          await confirmCode('ForgotPassword', address, sentId, code)
          setEmail(address)
        }}
      />
    )
  }

  const save = async (password: string) => {
    await finishReset(password)
    // The password is saved from here on: a failure must not read as if it were not.
    const destination = await signIn(email, password).catch(() => undefined)
    if (destination !== undefined) return leaveTo(destination)
    await navigate({
      to: '/sign-in',
      search: { login_hint: email, notice: 'password-changed' },
      replace: true,
    })
  }

  return (
    <NewPasswordForm
      email={email}
      title={reset.passwordTitle}
      submitLabel={reset.submit}
      submittingLabel={reset.submitting}
      error={error}
      onSubmit={(password) => attempt(() => save(password))}
    />
  )
}
