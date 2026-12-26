export type Options = {
  /** Whether emails can be sent: without them, nobody signs up nor resets a password here. */
  emails: boolean
}

function flagsOf(data: unknown): Options {
  const mode: unknown = Object(data).signInMode
  return { emails: mode !== 'SignIn' }
}

/** What this installation of Logto allows. When in doubt, everything: Logto refuses the rest. */
export async function readOptions(): Promise<Options> {
  try {
    const response = await fetch('/api/.well-known/sign-in-exp')
    return flagsOf(response.ok ? await response.json() : undefined)
  } catch {
    return { emails: true }
  }
}
