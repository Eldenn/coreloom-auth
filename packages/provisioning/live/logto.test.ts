// Runs against the stack of docker-compose.yml, once `pnpm logto:apply` has filled it.
import { beforeAll, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { SMTP_CONNECTOR_ID, smtpConfig } from '../src/emails.ts'
import { readEnvironment } from '../src/environment.ts'
import { connect, type ManagementApi } from '../src/management-api.ts'
import { buildPlan, desiredOf, findApplication, listApplications } from '../src/plan.ts'

const env = readEnvironment(process.env)
const mailpit = `http://localhost:${process.env.MAILPIT_PORT || '8026'}`
const messagesOutput = z.object({ messages: z.array(z.object({ Subject: z.string() })) })

let api: ManagementApi
beforeAll(async () => {
  api = await connect(env)
})

async function authorize(redirectUri: string): Promise<Response> {
  const application = findApplication(await listApplications(api), 'crew')
  const query = new URLSearchParams({
    client_id: application?.id ?? '',
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid profile email',
    state: 'state',
    // SHA-256 of nothing, in base64url: any challenge will do, the code is never exchanged.
    code_challenge: '47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU',
    code_challenge_method: 'S256',
  })
  return fetch(`${env.LOGTO_ENDPOINT}/oidc/auth?${query}`, { redirect: 'manual' })
}

describe('Logto, once configured', () => {
  it('has nothing left to change', async () => {
    const { changes } = await buildPlan(api, desiredOf(env), env.LOGTO_M2M_APP_ID)
    expect(changes.map(({ summary }) => summary)).toEqual([])
  })

  it('sends a person who signs in to Coreloom Crew to the sign-in page', async () => {
    const response = await authorize(`${env.CREW_API_URL}/auth/callback`)
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toContain('sign-in')
  })

  it('refuses a return address nobody declared', async () => {
    const response = await authorize('https://evil.test/auth/callback')
    expect(response.status).toBe(400)
  })

  it.each([
    ['en', 'Your Coreloom verification code'],
    ['fr', 'Votre code de vérification Coreloom'],
  ])('sends its emails in the language of the reader: %s', async (locale, subject) => {
    const to = `${locale}-${Date.now()}@coreloom.test`
    await api.send('POST', `/connectors/${SMTP_CONNECTOR_ID}/test`, {
      email: to,
      config: smtpConfig(env),
      locale,
    })
    const query = new URLSearchParams({ query: `to:"${to}"` })
    const response = await fetch(`${mailpit}/api/v1/search?${query}`)
    const { messages } = messagesOutput.parse(await response.json())
    expect(messages.map((message) => message.Subject)).toEqual([subject])
  })
})
