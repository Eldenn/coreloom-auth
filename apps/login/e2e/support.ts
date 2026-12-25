import { randomUUID } from 'node:crypto'
import { readEnvironment } from '@coreloom-auth/provisioning/environment'
import { connect } from '@coreloom-auth/provisioning/management-api'
import { findApplication, listApplications } from '@coreloom-auth/provisioning/plan'
import { test as base, expect, type Page } from '@playwright/test'

export const env = readEnvironment(process.env)
export const PASSWORD = 'correct-Horse-battery-9'
export const NEW_PASSWORD = 'another-Horse-battery-7'

const mailpit = `http://localhost:${process.env.MAILPIT_PORT || '8026'}`

export function newEmail(): string {
  return `ada-${randomUUID()}@coreloom.test`
}

async function readJson(url: string) {
  return (await fetch(url)).json()
}

/** Waits for the `count`th email sent to an address, and returns its subject and code. */
export async function readCode(
  email: string,
  count = 1,
): Promise<{ subject: string; code: string }> {
  const query = new URLSearchParams({ query: `to:"${email}"` })
  let messages: { ID: string; Subject: string }[] = []
  await expect(async () => {
    messages = (await readJson(`${mailpit}/api/v1/search?${query}`)).messages
    expect(messages).toHaveLength(count)
  }).toPass({ timeout: 10_000 })
  const latest = messages[0]
  const { Text } = await readJson(`${mailpit}/api/v1/message/${latest?.ID}`)
  return { subject: latest?.Subject ?? '', code: /\d{6}/.exec(Text)?.[0] ?? '' }
}

export function authorizationUrl(clientId: string, extra: Record<string, string> = {}): string {
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${env.CREW_API_URL}/auth/callback`,
    response_type: 'code',
    scope: 'openid profile email',
    state: 'state',
    code_challenge: '47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU',
    code_challenge_method: 'S256',
    ...extra,
  })
  return `${env.LOGTO_ENDPOINT}/oidc/auth?${query}`
}

/** Waits until the browser is back at Coreloom Crew with a code to exchange. */
export async function expectBackAtCrew(page: Page): Promise<void> {
  await page.waitForURL((url) => url.href.startsWith(`${env.CREW_API_URL}/auth/callback`))
  expect(new URL(page.url()).searchParams.get('code')).toBeTruthy()
}

export async function register(page: Page, email: string): Promise<void> {
  await page.getByRole('link', { name: 'Create one' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send the code' }).click()
  await page.getByLabel('Verification code').pressSequentially((await readCode(email)).code)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
}

type Fixtures = {
  /** Opens the pages the way Coreloom Crew does, with more OpenID Connect parameters if needed. */
  comeFromCrew: (extra?: Record<string, string>) => Promise<void>
}

export const test = base.extend<Fixtures>({
  comeFromCrew: async ({ page }, use) => {
    const blocked: string[] = []
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) blocked.push(message.text())
    })
    const crew = findApplication(await listApplications(await connect(env)), 'crew')
    if (!crew) throw new Error('Run `pnpm logto:apply` first')
    await use(async (extra) => {
      await page.goto(authorizationUrl(crew.id, extra))
    })
    expect(blocked).toEqual([])
  },
})
