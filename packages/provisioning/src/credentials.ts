import { z } from 'zod'
import type { Environment } from './environment.ts'
import type { ManagementApi } from './management-api.ts'
import { findApplication, listApplications } from './plan.ts'
import { declaredServices } from './services.ts'

const secretsOutput = z.array(z.object({ value: z.string(), expiresAt: z.number().nullable() }))

/** The settings a service needs to sign people in, as lines of a `.env` file. */
export async function serviceCredentials(
  api: ManagementApi,
  env: Environment,
  key: string,
): Promise<string> {
  const services = declaredServices(env)
  if (!services.some((service) => service.key === key)) {
    const known = services.map((service) => service.key).join(', ')
    throw new Error(`No service is called "${key}". Known services: ${known}.`)
  }
  const { clientId, clientSecret } = await credentialsOf(api, key)
  return [
    `OIDC_ISSUER=${env.LOGTO_ENDPOINT}/oidc`,
    `OIDC_CLIENT_ID=${clientId}`,
    `OIDC_CLIENT_SECRET=${clientSecret}`,
  ].join('\n')
}

export async function credentialsOf(
  api: ManagementApi,
  key: string,
): Promise<{ clientId: string; clientSecret: string }> {
  const application = findApplication(await listApplications(api), key)
  if (!application) throw new Error(`Logto does not know "${key}" yet: run "apply" first.`)
  const secrets = await api.get(`/applications/${application.id}/secrets`, secretsOutput)
  const secret = secrets.find(({ expiresAt }) => expiresAt === null || expiresAt > Date.now())
  if (!secret) throw new Error(`"${key}" has no valid secret: create one in Logto's console.`)
  return { clientId: application.id, clientSecret: secret.value }
}
