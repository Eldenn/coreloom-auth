import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useAppI18n } from '@/lib/app-i18n'
import { errorText, isSessionLost } from '@/logto/errors'

/** Runs a call to Logto and keeps what went wrong, in the page's language. */
export function useAttempt() {
  const navigate = useNavigate()
  const { messages } = useAppI18n()
  const [failure, setFailure] = useState<{ error: unknown }>()

  const attempt = async (action: () => Promise<unknown>): Promise<void> => {
    setFailure(undefined)
    try {
      await action()
    } catch (error) {
      if (isSessionLost(error)) await navigate({ to: '/unknown-session', replace: true })
      else setFailure({ error })
    }
  }

  return { attempt, error: failure && errorText(failure.error, messages) }
}
