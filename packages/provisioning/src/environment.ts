import { z } from 'zod'

const webUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ''))

// No default here: one meant for development would silently reach production. The development
// values are in `.env.example`.
const environmentSchema = z
  .object({
    LOGTO_ENDPOINT: webUrl,
    LOGTO_M2M_APP_ID: z.string(),
    LOGTO_M2M_APP_SECRET: z.string(),
    SMTP_HOST: z.string(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
    SMTP_SECURE: z.stringbool(),
    SMTP_FROM: z.string(),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    CREW_API_URL: webUrl,
    CREW_WEB_URL: webUrl,
    CREW_INTERNAL_API_URL: webUrl.optional(),
  })
  .refine((env) => (env.SMTP_USER === undefined) === (env.SMTP_PASSWORD === undefined), {
    path: ['SMTP_USER'],
    message: 'SMTP_USER and SMTP_PASSWORD go together',
  })

export type Environment = z.infer<typeof environmentSchema>

/** Reads the settings, or throws an error that names every missing or invalid variable. */
export function readEnvironment(source: Record<string, string | undefined>): Environment {
  // `NAME=` in a .env file means "not set", not an empty value.
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''))
  const result = environmentSchema.safeParse(filled)
  if (result.success) return result.data
  const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
  throw new Error(`Missing or invalid settings (see .env.example):\n${problems.join('\n')}`)
}
