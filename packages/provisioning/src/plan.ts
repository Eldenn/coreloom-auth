import { z } from 'zod'
import { emailTemplates, SMTP_CONNECTOR_ID, smtpConfig } from './emails.ts'
import type { Environment, MailServer } from './environment.ts'
import type { ManagementApi } from './management-api.ts'
import { matches } from './matches.ts'
import {
  APPS_SERVER_ID,
  applicationOf,
  CLI_KEY,
  declaredServices,
  type Application as Service,
} from './services.ts'
import { signInExperience } from './sign-in-experience.ts'

export type Change = {
  /** Shown to people: it never holds a value, since some are secrets. */
  summary: string
  apply: () => Promise<void>
}

/** What Logto must hold. */
export type Desired = {
  /** Without one, nobody can sign up, nor reset a password. */
  mail: MailServer | undefined
  services: readonly Service[]
}

export function desiredOf(env: Environment): Desired {
  return { mail: env, services: declaredServices(env) }
}

export type Plan = {
  /** In the order to apply them: Logto refuses sign-up by email without an email connector. */
  changes: readonly Change[]
  /** What Logto holds and this repository does not declare. Reported, never deleted. */
  warnings: readonly string[]
}

const connectorsOutput = z.array(
  z.object({ id: z.string(), connectorId: z.string(), type: z.string(), config: z.unknown() }),
)
const templatesOutput = z.array(
  z.object({ languageTag: z.string(), templateType: z.string(), details: z.unknown() }),
)
const applicationsOutput = z.array(
  z.looseObject({
    id: z.string(),
    name: z.string(),
    type: z.string(),
    customData: z.record(z.string(), z.unknown()),
  }),
)
export type Application = z.infer<typeof applicationsOutput>[number]

export function listApplications(api: ManagementApi): Promise<Application[]> {
  return api.get('/applications', applicationsOutput)
}

/** The application of a service. Two for one key is a state only a person can sort out. */
export function findApplication(
  applications: readonly Application[],
  key: string,
): Application | undefined {
  const found = applications.filter(({ customData }) => customData.coreloomService === key)
  if (found.length > 1) {
    const ids = found.map(({ id }) => id).join(', ')
    throw new Error(
      `Logto holds several applications for "${key}" (${ids}): delete the wrong ones.`,
    )
  }
  return found[0]
}

async function planEmailConnector(
  api: ManagementApi,
  mail: MailServer | undefined,
): Promise<Change[]> {
  const connectors = await api.get('/connectors', connectorsOutput)
  const current = connectors.find(({ connectorId }) => connectorId === SMTP_CONNECTOR_ID)
  if (!mail) {
    if (!current) return []
    return [
      {
        summary: 'delete the SMTP email connector',
        apply: () => api.send('DELETE', `/connectors/${current.id}`, undefined),
      },
    ]
  }
  const config = smtpConfig(mail)
  if (!current) {
    return [
      {
        summary: 'create the SMTP email connector',
        apply: () => api.send('POST', '/connectors', { connectorId: SMTP_CONNECTOR_ID, config }),
      },
    ]
  }
  if (matches(current.config, config)) return []
  return [
    {
      summary: 'update the SMTP email connector',
      apply: () => api.send('PATCH', `/connectors/${current.id}`, { config }),
    },
  ]
}

async function planEmailTemplates(api: ManagementApi): Promise<Change[]> {
  const current = await api.get('/email-templates', templatesOutput)
  const outdated = emailTemplates().filter(
    (template) => !current.some((candidate) => matches(candidate, template)),
  )
  if (outdated.length === 0) return []
  const names = outdated.map(({ languageTag, templateType }) => `${templateType} (${languageTag})`)
  return [
    {
      summary: `write ${outdated.length} email(s): ${names.join(', ')}`,
      apply: () => api.send('PUT', '/email-templates', { templates: outdated }),
    },
  ]
}

async function planSignInExperience(api: ManagementApi, emails: boolean): Promise<Change[]> {
  const current = await api.get('/sign-in-exp', z.record(z.string(), z.unknown()))
  const outdated = Object.fromEntries(
    Object.entries(signInExperience({ emails })).filter(
      ([key, value]) => !matches(current[key], value),
    ),
  )
  const fields = Object.keys(outdated)
  if (fields.length === 0) return []
  return [
    {
      summary: `update the sign-in settings: ${fields.join(', ')}`,
      apply: () => api.send('PATCH', '/sign-in-exp', outdated),
    },
  ]
}

export function planService(
  api: ManagementApi,
  applications: readonly Application[],
  service: Service,
): Change[] {
  const desired = applicationOf(service)
  const current = findApplication(applications, service.key)
  if (!current) {
    return [
      {
        summary: `declare ${service.name}`,
        apply: () => api.send('POST', '/applications', { ...desired, type: 'Traditional' }),
      },
    ]
  }
  if (current.type !== 'Traditional') {
    throw new Error(
      `${service.name} is a "${current.type}" application in Logto (${current.id}), and Logto cannot change a type: delete it, then run this again.`,
    )
  }
  if (matches(current, desired)) return []
  return [
    {
      summary: `update ${service.name}`,
      apply: () => api.send('PATCH', `/applications/${current.id}`, desired),
    },
  ]
}

function undeclared(
  ownId: string,
  applications: readonly Application[],
  services: readonly Service[],
) {
  const keys = new Set<unknown>([CLI_KEY, ...services.map(({ key }) => key)])
  const ownIds = [ownId, APPS_SERVER_ID]
  return applications
    .filter(({ id, customData }) => !ownIds.includes(id) && !keys.has(customData.coreloomService))
    .map(({ id, name }) => `application "${name}" (${id}) is not declared in this repository`)
}

/** Compares Logto with what this repository declares. It only reads: see `Change.apply`. */
export async function buildPlan(
  api: ManagementApi,
  { mail, services }: Desired,
  /** The application of whoever asks, which is never declared. */
  ownId: string,
): Promise<Plan> {
  const [connector, templates, experience, applications] = await Promise.all([
    planEmailConnector(api, mail),
    planEmailTemplates(api),
    planSignInExperience(api, mail !== undefined),
    listApplications(api),
  ])
  return {
    changes: [
      // Logto refuses to do without a connector it still needs.
      ...(mail ? [...connector, ...templates, ...experience] : [...experience, ...connector]),
      ...services.flatMap((service) => planService(api, applications, service)),
    ],
    warnings: undeclared(ownId, applications, services),
  }
}
