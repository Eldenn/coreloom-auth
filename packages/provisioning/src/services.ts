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

type Service = {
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

/** Every service that may use Coreloom Auth. A new one is added here, never in Logto's console. */
export function declaredServices(env: Environment): readonly Application[] {
  const services: Service[] = [
    {
      key: 'crew',
      name: 'Coreloom Crew',
      description: 'Tasks, for people and their teams of agents.',
      apiUrl: env.CREW_API_URL,
      internalApiUrl: env.CREW_INTERNAL_API_URL ?? env.CREW_API_URL,
      webUrl: env.CREW_WEB_URL,
    },
  ]
  // The paths are those of `@coreloom-auth/adonis`.
  return services.map(({ key, name, description, apiUrl, internalApiUrl, webUrl }) => ({
    ...{ key, name, description },
    redirectUris: [`${apiUrl}/auth/callback`],
    postLogoutRedirectUris: [webUrl],
    backchannelLogoutUri: `${internalApiUrl}/auth/backchannel-logout`,
  }))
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
