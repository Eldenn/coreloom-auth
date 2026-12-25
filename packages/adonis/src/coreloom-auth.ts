import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from 'jose'
import * as oidc from 'openid-client'
import type { CoreloomAuthConfig, Identity } from './config.ts'
import { InvalidLogoutToken } from './errors.ts'

const LOGOUT_EVENT = 'http://schemas.openid.net/event/backchannel-logout'

/** The first screen people see: they can still go from one to the other. */
export type Screen = 'register' | 'reset-password'

const FIRST_SCREENS: Record<Screen, string> = {
  register: 'register',
  'reset-password': 'reset_password',
}

/** What must be remembered between leaving for Logto and coming back. */
export type PendingSignIn = {
  state: string
  nonce: string
  codeVerifier: string
  returnTo: string
}

export type SignedIn = { identity: Identity; sid: string | null; idToken: string }

/** Talks to Logto. It knows nothing of HTTP requests or sessions. */
export class CoreloomAuth {
  readonly config: CoreloomAuthConfig
  #client: Promise<oidc.Configuration> | undefined
  #keys: ReturnType<typeof createRemoteJWKSet> | undefined

  constructor(config: CoreloomAuthConfig) {
    this.config = config
  }

  /** Read once, at the first sign-in: the service starts and keeps working while Logto is down. */
  async #getClient(): Promise<oidc.Configuration> {
    const { issuer, clientId, clientSecret } = this.config
    const url = new URL(issuer)
    this.#client ??= oidc.discovery(
      url,
      clientId,
      undefined,
      oidc.ClientSecretBasic(clientSecret),
      // The library refuses plain HTTP; a local installation has nothing else.
      url.protocol === 'http:' ? { execute: [oidc.allowInsecureRequests] } : undefined,
    )
    try {
      return await this.#client
    } catch (error) {
      this.#client = undefined
      throw error
    }
  }

  get #callbackUrl(): URL {
    return new URL('/auth/callback', this.config.apiUrl)
  }

  async startSignIn(
    returnTo: string,
    screen?: Screen,
  ): Promise<{ url: string; pending: PendingSignIn }> {
    const client = await this.#getClient()
    const pending = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      codeVerifier: oidc.randomPKCECodeVerifier(),
      returnTo,
    }
    const url = oidc.buildAuthorizationUrl(client, {
      redirect_uri: this.#callbackUrl.href,
      scope: 'openid profile email',
      state: pending.state,
      nonce: pending.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(pending.codeVerifier),
      code_challenge_method: 'S256',
      ...(screen === undefined ? {} : { first_screen: FIRST_SCREENS[screen] }),
    })
    return { url: url.href, pending }
  }

  /** Exchanges the code Logto sent back with the browser for the identity of the person. */
  async finishSignIn(queryString: string, pending: PendingSignIn): Promise<SignedIn> {
    const client = await this.#getClient()
    const url = this.#callbackUrl
    url.search = queryString
    const tokens = await oidc.authorizationCodeGrant(client, url, {
      expectedState: pending.state,
      expectedNonce: pending.nonce,
      pkceCodeVerifier: pending.codeVerifier,
    })
    const claims = tokens.claims()
    if (!claims || !tokens.id_token) throw new Error('Logto returned no ID token')
    return {
      identity: {
        logtoId: claims.sub,
        email: typeof claims.email === 'string' ? claims.email : null,
        emailVerified: claims.email_verified === true,
        name: typeof claims.name === 'string' ? claims.name : null,
      },
      sid: typeof claims.sid === 'string' ? claims.sid : null,
      idToken: tokens.id_token,
    }
  }

  /** The address that also closes the session at Logto, and so at every other service. */
  async signOutUrl(idToken: string): Promise<string> {
    return oidc.buildEndSessionUrl(await this.#getClient(), {
      id_token_hint: idToken,
      post_logout_redirect_uri: this.config.webUrl,
    }).href
  }

  /** Checks that a request to close sessions comes from Logto, and says which ones. */
  async readLogoutToken(token: string): Promise<{ sub: string; sid: string | null }> {
    const { issuer, jwks_uri } = (await this.#getClient()).serverMetadata()
    if (!jwks_uri) throw new Error('Logto publishes no signing keys')
    this.#keys ??= createRemoteJWKSet(new URL(jwks_uri))
    const { payload } = await jwtVerify(token, this.#keys, {
      issuer,
      audience: this.config.clientId,
      requiredClaims: ['iat', 'jti', 'sub', 'events'],
      maxTokenAge: '5 minutes',
      clockTolerance: 30,
    }).catch((error: unknown) => {
      // An answer other than 400 tells an outage of Logto's keys from a forged token.
      if (error instanceof joseErrors.JWKSTimeout || !(error instanceof joseErrors.JOSEError)) {
        throw error
      }
      throw new InvalidLogoutToken(undefined, { cause: error })
    })
    const { sub, sid, events } = payload
    const isLogout = typeof events === 'object' && events !== null && LOGOUT_EVENT in events
    // A nonce means an ID token, which the browser has seen: it must not close anything.
    if (!sub || !isLogout || 'nonce' in payload) throw new InvalidLogoutToken()
    return { sub, sid: typeof sid === 'string' ? sid : null }
  }
}
