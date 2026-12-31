import { z } from 'zod'

export const webUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ''))

// No default here: one meant for development would silently reach production. The development
// values are in `.env.example`.
const mailServerFields = {
  SMTP_HOST: z.string(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
  SMTP_SECURE: z.stringbool(),
  SMTP_FROM: z.string(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
}
const isUserComplete = (env: {
  SMTP_USER?: string | undefined
  SMTP_PASSWORD?: string | undefined
}) => (env.SMTP_USER === undefined) === (env.SMTP_PASSWORD === undefined)
const incompleteUser = {
  path: ['SMTP_USER'],
  message: 'SMTP_USER and SMTP_PASSWORD go together',
}

const mailServerSchema = z.object(mailServerFields).refine(isUserComplete, incompleteUser)
export type MailServer = z.infer<typeof mailServerSchema>

const environmentSchema = z
  .object({
    LOGTO_ENDPOINT: webUrl,
    LOGTO_M2M_APP_ID: z.string(),
    LOGTO_M2M_APP_SECRET: z.string(),
    ...mailServerFields,
    CREW_API_URL: webUrl,
    CREW_WEB_URL: webUrl,
    CREW_INTERNAL_API_URL: webUrl.optional(),
  })
  .refine(isUserComplete, incompleteUser)

export type Environment = z.infer<typeof environmentSchema>
/** How to reach Logto, and as whom. */
export type LogtoAccess = Pick<
  Environment,
  'LOGTO_ENDPOINT' | 'LOGTO_M2M_APP_ID' | 'LOGTO_M2M_APP_SECRET'
>

// What an installation gives: Logto as its containers reach it, and a mail server or nothing.
const installationSchema = z.object({
  APP_URL: webUrl,
  DB_URL: z.string(),
  LOGTO_ENDPOINT: webUrl,
  LOGTO_M2M_APP_SECRET: z.string().min(32),
})
export type Installation = z.infer<typeof installationSchema> & { mail: MailServer | undefined }

const appsServerSchema = z.object({
  DB_URL: z.string(),
  /** Logto, as this server reaches it. */
  LOGTO_ENDPOINT: webUrl,
  /** Logto, as browsers reach it: the one its tokens name. */
  LOGTO_PUBLIC_URL: webUrl,
  /** How Logto reaches this machine, to tell the apps that run on it when someone signs out. */
  HOST_FROM_LOGTO: z.string(),
  PORT: z.coerce.number().int().min(1).max(65_535),
})
export type AppsServerSettings = z.infer<typeof appsServerSchema>

type Source = Record<string, string | undefined>

/** Reads the settings, or throws an error that names every missing or invalid variable. */
export function readEnvironment(source: Source): Environment {
  return read(environmentSchema, source, 'see .env.example')
}

export function readAppsServerSettings(source: Source): AppsServerSettings {
  return read(appsServerSchema, source, 'see the service "apps" of docker-compose.yml')
}

/** The settings of hub/coreloom.yaml. Without a mail server, only the Hub creates accounts. */
export function readInstallation(source: Source): Installation {
  const installation = read(installationSchema, source, 'see hub/coreloom.yaml')
  if (!source.SMTP_HOST) return { ...installation, mail: undefined }
  const port = source.SMTP_PORT || '587'
  // On any other port, the connection becomes safe once open.
  const mail = { ...source, SMTP_PORT: port, SMTP_SECURE: String(port === '465') }
  return { ...installation, mail: read(mailServerSchema, mail, 'see hub/coreloom.yaml') }
}

function read<Output>(schema: z.ZodType<Output>, source: Source, where: string): Output {
  // `NAME=` in a .env file means "not set", not an empty value.
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''))
  const result = schema.safeParse(filled)
  if (result.success) return result.data
  const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
  throw new Error(`Missing or invalid settings (${where}):\n${problems.join('\n')}`)
}
