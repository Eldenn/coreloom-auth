// The parts of Logto's Experience API these pages use. The page and Logto share one origin, so the
// browser sends the cookie that identifies the sign-in in progress.

/** What a person proves with a code sent by email. */
export type CodePurpose = 'Register' | 'ForgotPassword'

export class LogtoError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`Logto answered ${code}`)
    this.name = 'LogtoError'
    this.code = code
  }
}

function field(data: unknown, name: string): string | undefined {
  if (typeof data !== 'object' || data === null) return undefined
  const value: unknown = Reflect.get(data, name)
  return typeof value === 'string' ? value : undefined
}

async function call(method: 'POST' | 'PUT', path: string, body?: unknown): Promise<unknown> {
  const response = await fetch(`/api/experience${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      // Logto writes its emails in this language: the page's, not the browser's.
      'accept-language': document.documentElement.lang,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  // A 204 has no body, and a proxy error is not JSON.
  const data: unknown = await response.json().catch(() => undefined)
  if (!response.ok) throw new LogtoError(field(data, 'code') ?? `http.${response.status}`)
  return data
}

async function callFor(name: string, path: string, body?: unknown): Promise<string> {
  const value = field(await call('POST', path, body), name)
  if (value === undefined) throw new LogtoError('unexpected_answer')
  return value
}

const start = (interactionEvent: 'SignIn' | CodePurpose) => call('PUT', '', { interactionEvent })
const emailIdentifier = (email: string) => ({ type: 'email', value: email })

/** Signs in and returns the address that takes the person back to the service. */
export async function signIn(email: string, password: string): Promise<string> {
  await start('SignIn')
  const verificationId = await callFor('verificationId', '/verification/password', {
    identifier: emailIdentifier(email),
    password,
  })
  await call('POST', '/identification', { verificationId })
  return callFor('redirectTo', '/submit')
}

/** Sends a 6-digit code and returns the id to check it with. */
export async function sendCode(purpose: CodePurpose, email: string): Promise<string> {
  await start(purpose)
  return callFor('verificationId', '/verification/verification-code', {
    interactionEvent: purpose,
    identifier: emailIdentifier(email),
  })
}

/** Checks the code, then ties the email it proves to the registration or the reset. */
export async function confirmCode(
  purpose: CodePurpose,
  email: string,
  sentId: string,
  code: string,
): Promise<void> {
  const verificationId = await callFor('verificationId', '/verification/verification-code/verify', {
    identifier: emailIdentifier(email),
    verificationId: sentId,
    code,
  })
  try {
    await call('POST', '/identification', { verificationId })
  } catch (error) {
    // A registration keeps the email, then says that the password is missing: it is asked next.
    const passwordMissing = error instanceof LogtoError && error.code === 'user.missing_profile'
    if (purpose !== 'Register' || !passwordMissing) throw error
  }
}

/** Creates the account and returns the address that takes the person back to the service. */
export async function finishRegistration(password: string): Promise<string> {
  await call('POST', '/profile', { type: 'password', value: password })
  await call('POST', '/identification', {})
  return callFor('redirectTo', '/submit')
}

/** Saves the new password. The person is not signed in yet. */
export async function finishReset(password: string): Promise<void> {
  await call('PUT', '/profile/password', { password })
  await call('POST', '/submit')
}
