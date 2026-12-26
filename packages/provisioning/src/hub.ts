// What Coreloom Hub runs in the container "accounts": the settings of Logto when it starts, then one
// command at a time. Each reads JSON on its input and answers with JSON: secrets never show up in
// the list of processes. See hub/README.md.
import { json } from 'node:stream/consumers'
import { z } from 'zod'
import { grantAccess, PROVISIONING_APP_ID } from './access.ts'
import { credentialsOf } from './credentials.ts'
import type { Installation } from './environment.ts'
import { connect, type ManagementApi } from './management-api.ts'
import { savePerson } from './people.ts'
import { buildPlan, findApplication, listApplications, planService } from './plan.ts'
import type { Application } from './services.ts'

const path = z.string().startsWith('/')
const declareInput = z.object({
  id: z.string().regex(/^coreloom-[a-z][a-z0-9-]*$/),
  name: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
  callback: path,
  backchannelLogout: path,
})
const withdrawInput = z.object({ id: declareInput.shape.id })
const personInput = z.object({
  email: z.email(),
  password: z.string().min(1),
  name: z.string().optional(),
})

/** Where the container of Logto listens for its own calls: see apps/logto/relay.mjs. */
const RELAY_URL = 'http://127.0.0.1:3003'

export function applicationFor(app: z.infer<typeof declareInput>): Application {
  const url = new URL(app.url)
  return {
    key: app.id,
    name: app.name,
    description: 'Installed by Coreloom Hub.',
    redirectUris: [new URL(app.callback, url).href],
    postLogoutRedirectUris: [url.origin, url.href].filter((it, at, all) => all.indexOf(it) === at),
    backchannelLogoutUri: `${RELAY_URL}/${url.hostname.split('.', 1)[0]}${app.backchannelLogout}`,
  }
}

async function start(installation: Installation, connectNow: () => Promise<ManagementApi>) {
  await grantAccess(installation.DB_URL, installation.LOGTO_M2M_APP_SECRET)
  const desired = { mail: installation.mail, services: [] }
  const { changes } = await buildPlan(await connectNow(), desired, PROVISIONING_APP_ID)
  for (const { summary, apply } of changes) {
    await apply()
    console.log(`Done: ${summary}`)
  }
  console.log('Coreloom Auth is ready.')
}

const COMMANDS: Record<string, (api: ManagementApi, input: unknown) => Promise<unknown>> = {
  declare: async (api, input) => {
    const service = applicationFor(declareInput.parse(input))
    for (const change of planService(api, await listApplications(api), service)) {
      await change.apply()
    }
    return credentialsOf(api, service.key)
  },
  withdraw: async (api, input) => {
    const current = findApplication(await listApplications(api), withdrawInput.parse(input).id)
    if (current) await api.send('DELETE', `/applications/${current.id}`, undefined)
    return {}
  },
  'save-person': (api, input) => savePerson(api, personInput.parse(input)),
}

export async function run(command: string | undefined, installation: Installation) {
  const connectNow = () => connect({ ...installation, LOGTO_M2M_APP_ID: PROVISIONING_APP_ID })
  if (command === 'start') return start(installation, connectNow)
  const known = Object.hasOwn(COMMANDS, command ?? '') ? COMMANDS[command ?? ''] : undefined
  if (!known) throw new Error(`Usage: start | ${Object.keys(COMMANDS).join(' | ')}`)
  const input: unknown = await json(process.stdin)
  console.log(JSON.stringify(await known(await connectNow(), input)))
}
