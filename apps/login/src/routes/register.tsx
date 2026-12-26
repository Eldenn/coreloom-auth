import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { EmailCodeSteps } from '@/components/email-code-steps'
import { NewPasswordForm } from '@/components/new-password-form'
import { NoEmailCard } from '@/components/no-email-card'
import { useAppI18n } from '@/lib/app-i18n'
import { readLoginHint } from '@/lib/search'
import { useAttempt } from '@/lib/use-attempt'
import { confirmCode, finishRegistration, LogtoError } from '@/logto/experience'
import { leaveTo } from '@/logto/leave'
import { readOptions } from '@/logto/options'

export const Route = createFileRoute('/register')({
  validateSearch: (search: Record<string, unknown>): { login_hint?: string | undefined } => ({
    login_hint: readLoginHint(search),
  }),
  loader: readOptions,
  component: RegisterPage,
})

function RegisterPage() {
  return Route.useLoaderData().emails ? <Register /> : <NoEmailCard />
}

function Register() {
  const { login_hint } = Route.useSearch()
  const navigate = useNavigate()
  const { register } = useAppI18n().messages
  const { attempt, error } = useAttempt()
  const [email, setEmail] = useState<string>()

  // Said only once the code proves that the address is theirs: nobody can probe someone else's.
  const checkCode = async (address: string, sentId: string, code: string) => {
    try {
      await confirmCode('Register', address, sentId, code)
      setEmail(address)
    } catch (error) {
      const exists = error instanceof LogtoError && error.code === 'user.email_already_in_use'
      if (!exists) throw error
      await navigate({
        to: '/sign-in',
        search: { login_hint: address, notice: 'account-exists' },
        replace: true,
      })
    }
  }

  if (email === undefined) {
    return (
      <EmailCodeSteps
        purpose="Register"
        title={register.title}
        description={register.description}
        defaultEmail={login_hint}
        onCode={checkCode}
      />
    )
  }
  return (
    <NewPasswordForm
      email={email}
      title={register.passwordTitle}
      submitLabel={register.submit}
      submittingLabel={register.submitting}
      error={error}
      onSubmit={(password) => attempt(async () => leaveTo(await finishRegistration(password)))}
    />
  )
}
