import type { Environment } from './environment.ts'

export type Service = {
  /** Identifies the service in Logto. Never change it: the service would get new credentials. */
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
export function declaredServices(env: Environment): readonly Service[] {
  return [
    {
      key: 'crew',
      name: 'Coreloom Crew',
      description: 'Tasks, for people and their teams of agents.',
      apiUrl: env.CREW_API_URL,
      internalApiUrl: env.CREW_INTERNAL_API_URL ?? env.CREW_API_URL,
      webUrl: env.CREW_WEB_URL,
    },
  ]
}

/** The application Logto must hold for a service. The paths are those of `@coreloom-auth/adonis`. */
export function applicationOf(service: Service) {
  return {
    name: service.name,
    description: service.description,
    oidcClientMetadata: {
      redirectUris: [`${service.apiUrl}/auth/callback`],
      postLogoutRedirectUris: [service.webUrl],
      backchannelLogoutUri: `${service.internalApiUrl}/auth/backchannel-logout`,
      backchannelLogoutSessionRequired: true,
    },
    customData: { coreloomService: service.key },
  }
}
