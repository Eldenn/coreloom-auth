import type { Environment } from './environment.ts'

/** What Logto must hold for a service, wherever it is declared. */
export type Application = {
  /** Identifies the service in Logto. Never change it: the service would get new credentials. */
  key: string
  name: string
  description: string
  redirectUris: string[]
  postLogoutRedirectUris: string[]
  backchannelLogoutUri: string
}

/** What an app says of itself, before the paths of `@coreloom-auth/adonis` are added. */
export type Service = {
  key: string
  name: string
  description: string
  /** Public address of its API, which handles the sign-in. */
  apiUrl: string
  /** Its API as Logto reaches it, to close sessions: not always the public address, in Docker. */
  internalApiUrl: string
  /** Public address of its pages, where the browser returns after a sign-out. */
  webUrl: string
}

/** The application people sign in to from a terminal, and the one of the server it talks to. */
export const CLI_KEY = 'coreloom-cli'
export const APPS_SERVER_ID = 'coreloom-apps-server'

const CREW_KEY = 'crew'
/** What an app cannot call itself: it would take the sign-ins and the secret of a service from here. */
export const RESERVED_KEYS: readonly string[] = [CLI_KEY, CREW_KEY]

/**
 * The services every stack has. An app can also declare itself, with packages/cli. Never add one in
 * Logto's console.
 */
export function declaredServices(env: Environment): readonly Application[] {
  const services: Service[] = [
    {
      key: CREW_KEY,
      name: 'Coreloom Crew',
      description: 'Tasks, for people and their teams of agents.',
      apiUrl: env.CREW_API_URL,
      internalApiUrl: env.CREW_INTERNAL_API_URL ?? env.CREW_API_URL,
      webUrl: env.CREW_WEB_URL,
    },
  ]
  return services.map(applicationAt)
}

/** The paths are those of `@coreloom-auth/adonis`. */
export function applicationAt(service: Service): Application {
  const { key, name, description, apiUrl, internalApiUrl, webUrl } = service
  return {
    ...{ key, name, description },
    redirectUris: [`${apiUrl}/auth/callback`],
    postLogoutRedirectUris: [webUrl],
    backchannelLogoutUri: `${internalApiUrl}/auth/backchannel-logout`,
  }
}

/** The same, in Logto's own terms. */
export function applicationOf(application: Application) {
  const { key, name, description, redirectUris, postLogoutRedirectUris } = application
  return {
    ...{ name, description },
    oidcClientMetadata: {
      redirectUris,
      postLogoutRedirectUris,
      backchannelLogoutUri: application.backchannelLogoutUri,
      backchannelLogoutSessionRequired: true,
    },
    customData: { coreloomService: key },
  }
}
