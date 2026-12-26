import { randomUUID } from 'node:crypto'
import { readEnvironment } from '@coreloom-auth/provisioning/environment'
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

/** Who Coreloom Crew says is signed in, in this browser. */
export async function personAtCrew(page: Page): Promise<string | undefined> {
  const response = await page.request.get(`${env.CREW_API_URL}/auth/me`)
  return response.ok() ? (await response.json()).email : undefined
}

/** Waits until the browser is back at Coreloom Crew, signed in. */
export async function expectBackAtCrew(page: Page, email: string): Promise<void> {
  await page.waitForURL(`${env.CREW_WEB_URL}/`)
  expect(await personAtCrew(page)).toBe(email)
}

export async function register(page: Page, email: string): Promise<void> {
  await page.getByRole('link', { name: 'Create one' }).click()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send the code' }).click()
  await page.getByLabel('Verification code').pressSequentially((await readCode(email)).code)
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
}

type Fixtures = {
  /** Opens the pages the way Coreloom Crew does. */
  comeFromCrew: (screen?: 'register' | 'reset-password') => Promise<void>
}

export const test = base.extend<Fixtures>({
  comeFromCrew: async ({ page }, use) => {
    const blocked: string[] = []
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) blocked.push(message.text())
    })
    await use(async (screen) => {
      await page.goto(`${env.CREW_API_URL}/auth/login${screen ? `?screen=${screen}` : ''}`)
    })
    expect(blocked).toEqual([])
  },
})
