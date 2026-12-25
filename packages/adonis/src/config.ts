import type { HttpContext } from '@adonisjs/core/http'

/** Who signed in, as Logto vouches for them. */
export type Identity = {
  /** Never changes, unlike the email: it is what an account must be found by. */
  logtoId: string
  email: string | null
  emailVerified: boolean
  name: string | null
}

export type CoreloomAuthConfig = {
  /** Address of Logto, `/oidc` included. */
  issuer: string
  clientId: string
  clientSecret: string
  /** Public address of this API: the browser comes back to `<apiUrl>/auth/callback`. */
  apiUrl: string
  /** Public address of the pages: people land there once signed in or out. */
  webUrl: string
  /** Finds or creates the local account, then opens the session with the guard of the service. */
  signIn: (ctx: HttpContext, identity: Identity) => Promise<void>
}

export function defineConfig(config: CoreloomAuthConfig): CoreloomAuthConfig {
  return config
}
