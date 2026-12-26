import { createFileRoute } from '@tanstack/react-router'
import { LoginForm } from '@/components/login-form'
import { useAppI18n } from '@/lib/app-i18n'
import { readLoginHint } from '@/lib/search'
import { useAttempt } from '@/lib/use-attempt'
import { signIn } from '@/logto/experience'
import { leaveTo } from '@/logto/leave'
import { readOptions } from '@/logto/options'

type Notice = 'account-exists' | 'password-changed'
type SignInSearch = { login_hint?: string | undefined; notice?: Notice | undefined }

export const Route = createFileRoute('/sign-in')({
  validateSearch: (search: Record<string, unknown>): SignInSearch => ({
    login_hint: readLoginHint(search),
    notice:
      search.notice === 'account-exists' || search.notice === 'password-changed'
        ? search.notice
        : undefined,
  }),
  loader: readOptions,
  component: SignIn,
})

function SignIn() {
  const { emails } = Route.useLoaderData()
  const { login_hint, notice } = Route.useSearch()
  const { messages } = useAppI18n()
  const { attempt, error } = useAttempt()
  return (
    <LoginForm
      description={notice ? messages.notices[notice] : messages.signIn.description}
      defaultEmail={login_hint}
      forgotPasswordHref="/reset-password"
      signUpHref={emails ? '/register' : undefined}
      error={error}
      onSubmit={({ email, password }) =>
        attempt(async () => leaveTo(await signIn(email, password)))
      }
    />
  )
}
