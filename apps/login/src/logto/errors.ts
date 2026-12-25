import type { Messages } from '@/messages'
import { LogtoError } from './experience'

const ERRORS: Record<string, keyof Messages['errors']> = {
  'session.invalid_credentials': 'credentials',
  'user.user_not_exist': 'credentials',
  'user.suspended': 'suspended',
  'verification_code.not_found': 'code',
  'verification_code.code_mismatch': 'code',
  'verification_code.expired': 'code',
  'verification_code.exceed_max_try': 'codeAttempts',
  'session.verification_blocked_too_many_attempts': 'tooMany',
  'request.message_rate_limited': 'tooMany',
  'password.rejected': 'passwordRejected',
  'user.same_password': 'samePassword',
}

// Logto forgot the sign-in: too old, already finished, or opened without coming from a service.
const SESSION_LOST = new Set([
  'session.not_found',
  'session.interaction_not_found',
  'session.identifier_not_found',
  'session.verification_session_not_found',
])

export function errorText(error: unknown, messages: Messages): string {
  const key = error instanceof LogtoError ? ERRORS[error.code] : undefined
  return messages.errors[key ?? 'unexpected']
}

export function isSessionLost(error: unknown): boolean {
  return error instanceof LogtoError && SESSION_LOST.has(error.code)
}
