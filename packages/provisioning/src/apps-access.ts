import { z } from 'zod'
import type { ManagementApi } from './management-api.ts'
import { matches } from './matches.ts'
import { findPerson } from './people.ts'
import { findApplication, listApplications } from './plan.ts'
import { APPS_SERVER_ID, CLI_KEY } from './services.ts'

// Logto never lets a person use its Management API, only machines. So people get a permission of
// ours, on a resource of ours, and the server of apps-server.ts acts for them.
/** Only a name: nothing is sent there. */
export const APPS_RESOURCE = 'https://apps.coreloom-auth'
export const APPS_SCOPE = 'manage:apps'
const APPS_ROLE = 'Coreloom apps administrator'
/** Also how long someone keeps their access once the role is taken back. */
const ACCESS_TOKEN_SECONDS = 600

const resourcesOutput = z.array(
  z.object({
    id: z.string(),
    indicator: z.string(),
    scopes: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
)
const rolesOutput = z.array(z.object({ id: z.string(), name: z.string().optional() }))

const CLI_APPLICATION = {
  name: 'Coreloom Auth, from a terminal',
  description: 'The coreloom-auth command.',
  // Logto accepts any port on this address, as RFC 8252 asks: the command takes a free one.
  oidcClientMetadata: { redirectUris: ['http://127.0.0.1/callback'], postLogoutRedirectUris: [] },
  customData: { coreloomService: CLI_KEY },
}

const SERVER_APPLICATION = {
  name: 'Coreloom apps server',
  description: 'Declares apps for the coreloom-auth command.',
}

/** Tells the server apart in the console: its access is made with the name of the provisioning. */
export async function nameServer(api: ManagementApi): Promise<void> {
  const current = (await listApplications(api)).find(({ id }) => id === APPS_SERVER_ID)
  if (!current || matches(current, SERVER_APPLICATION)) return
  await api.send('PATCH', `/applications/${APPS_SERVER_ID}`, SERVER_APPLICATION)
}

/** Gives Logto what the command needs, and returns its client id. Safe to run again. */
export async function prepareCli(api: ManagementApi): Promise<string> {
  await prepareRole(api, await prepareScope(api))
  return prepareApplication(api)
}

async function prepareScope(api: ManagementApi): Promise<string> {
  const find = async () =>
    (await api.get('/resources?includeScopes=true', resourcesOutput)).find(
      ({ indicator }) => indicator === APPS_RESOURCE,
    )
  if (!(await find())) {
    await api.send('POST', '/resources', {
      name: 'Coreloom apps',
      indicator: APPS_RESOURCE,
      accessTokenTtl: ACCESS_TOKEN_SECONDS,
    })
  }
  const resource = await find()
  if (!resource) throw new Error('Logto did not keep the resource of the apps')
  const scopeOf = (scopes: typeof resource.scopes) => scopes.find(({ name }) => name === APPS_SCOPE)
  if (!scopeOf(resource.scopes)) {
    await api.send('POST', `/resources/${resource.id}/scopes`, {
      name: APPS_SCOPE,
      description: 'Declare apps, and read their credentials.',
    })
  }
  const scope = scopeOf((await find())?.scopes ?? [])
  if (!scope) throw new Error('Logto did not keep the permission on the apps')
  return scope.id
}

const findRole = async (api: ManagementApi) =>
  (await api.get('/roles', rolesOutput)).find(({ name }) => name === APPS_ROLE)

async function prepareRole(api: ManagementApi, scopeId: string): Promise<void> {
  if (await findRole(api)) return
  await api.send('POST', '/roles', {
    name: APPS_ROLE,
    description: 'Manages apps with the coreloom-auth command.',
    type: 'User',
    scopeIds: [scopeId],
  })
}

async function prepareApplication(api: ManagementApi): Promise<string> {
  const current = findApplication(await listApplications(api), CLI_KEY)
  if (!current) await api.send('POST', '/applications', { ...CLI_APPLICATION, type: 'Native' })
  else if (!matches(current, CLI_APPLICATION)) {
    await api.send('PATCH', `/applications/${current.id}`, CLI_APPLICATION)
  }
  const application = current ?? findApplication(await listApplications(api), CLI_KEY)
  if (!application) throw new Error('Logto did not keep the application of the command')
  return application.id
}

/** Lets the person who has this email manage apps. */
export async function grantAppsRole(api: ManagementApi, email: string): Promise<void> {
  const [role, person] = [await findRole(api), await findPerson(api, email)]
  if (!role) throw new Error('Logto does not have the role yet: run `pnpm logto:up` first.')
  if (!person) throw new Error(`Nobody has the email ${email}: create the account first.`)
  const held = await api.get(`/users/${person.id}/roles`, rolesOutput)
  if (held.some(({ id }) => id === role.id)) return
  await api.send('POST', `/users/${person.id}/roles`, { roleIds: [role.id] })
}
