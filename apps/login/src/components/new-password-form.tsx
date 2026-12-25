import { describePolicy, validatePassword } from '@coreloom-auth/auth-policy'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { useAppForm } from '@/components/ui/form'
import { PasswordStrength } from '@/components/ui/password-strength'
import { useAppI18n } from '@/lib/app-i18n'

/** A new password checked against the rules Logto enforces, for an account being created or reset. */
export function NewPasswordForm({
  email,
  title,
  submitLabel,
  submittingLabel,
  error,
  onSubmit,
}: {
  email: string
  title: string
  submitLabel: string
  submittingLabel: string
  error: string | undefined
  onSubmit: (password: string) => Promise<void>
}) {
  const { locale, messages } = useAppI18n()
  const rules = describePolicy(locale).map(({ code, label }) => ({
    label,
    // An empty field meets some of the rules, which must not look done.
    test: (password: string) =>
      password !== '' && !validatePassword(password, { email }).includes(code),
  }))
  const form = useAppForm({
    defaultValues: { password: '' },
    onSubmit: ({ value }) => onSubmit(value.password),
  })

  return (
    <Card className="gap-5 px-6 py-6">
      <CardHeader className="text-center">
        <CardTitle asChild className="m-0 text-[22px]">
          <h1>{title}</h1>
        </CardTitle>
        <CardDescription className="text-[14px]">{email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          {/* Password managers file the new password under this email. */}
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <FieldGroup className="gap-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form.AppField
              name="password"
              validators={{
                onChange: ({ value }) =>
                  validatePassword(value, { email }).length > 0
                    ? messages.password.invalid
                    : undefined,
              }}
            >
              {(field) => (
                <>
                  <field.PasswordField
                    label={messages.password.label}
                    autoComplete="new-password"
                    autoFocus
                  />
                  <PasswordStrength password={field.state.value} rules={rules} />
                </>
              )}
            </form.AppField>
            <form.AppForm>
              <form.SubmitButton className="w-full" pendingLabel={submittingLabel}>
                {submitLabel}
              </form.SubmitButton>
            </form.AppForm>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
