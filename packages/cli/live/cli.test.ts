// Runs against the stack of docker-compose.yml, once `pnpm logto:access` has given access to it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { grantAppsRole } from '@coreloom-auth/provisioning/apps-access'
import { readEnvironment } from '@coreloom-auth/provisioning/environment'
import { connect, type ManagementApi } from '@coreloom-auth/provisioning/management-api'
import { findPerson, savePerson } from '@coreloom-auth/provisioning/people'
import { findApplication, listApplications } from '@coreloom-auth/provisioning/plan'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { z } from 'zod'
import { init } from '../src/init.ts'
import { login } from '../src/login.ts'
import { register } from '../src/register.ts'
import { logout, whoami } from '../src/session.ts'

const SERVER = 'http://localhost:3004'
const env = readEnvironment(process.env)
const id = `cli-test-${Date.now()}`
const email = `${id}@coreloom.test`
// Fixed: a random one sometimes holds a sequence, which the rules refuse.
const password = 'correct-Horse-battery-9'
const root = mkdtempSync(path.join(tmpdir(), 'coreloom-auth-live-'))
const config = path.join(root, 'config')

let api: ManagementApi
beforeAll(async () => {
  process.env.XDG_CONFIG_HOME = config
  api = await connect(env)
  const saved = await savePerson(api, { email, password })
  if (!saved.ok) throw new Error(`The password misses ${saved.rules.join(', ')}`)
  execFileSync('git', ['init', '-q'], { cwd: root })
  writeFileSync(path.join(root, '.gitignore'), '.env\n')
  writeFileSync(path.join(root, '.env'), 'PORT=3335\nOIDC_CLIENT_ID=\n')
  const app = { apiUrl: 'http://localhost:3335', webUrl: 'http://localhost:5175' }
  const manifest = { id, name: 'Live test', ...app, envFile: '.env' }
  mkdirSync(path.join(root, '.coreloom'))
  writeFileSync(path.join(root, '.coreloom/auth.json'), JSON.stringify(manifest))
})
afterAll(async () => {
  const app = findApplication(await listApplications(api), id)
  if (app) await api.send('DELETE', `/applications/${app.id}`, undefined)
  const person = await findPerson(api, email)
  if (person) await api.send('DELETE', `/users/${person.id}`, undefined)
})

/** What the sign-in page does, without a browser: Logto follows the person with its cookies. */
async function signInAt(address: string): Promise<void> {
  const cookies = new Map<string, string>()
  const visit = async (url: string, init: RequestInit = {}) => {
    const cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    const headers = { cookie, 'content-type': 'application/json' }
    const response = await fetch(url, { ...init, headers, redirect: 'manual' })
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line) ?? []
      if (name !== undefined && value !== undefined) cookies.set(name, value)
    }
    return response
  }
  const send = async (method: string, route: string, body?: unknown) => {
    const response = await visit(`${env.LOGTO_ENDPOINT}/api/experience${route}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    if (!response.ok) throw new Error(`${route} answered ${response.status}`)
    return z.record(z.string(), z.unknown()).parse(await response.json().catch(() => ({})))
  }

  await visit(address)
  await send('PUT', '', { interactionEvent: 'SignIn' })
  const identifier = { type: 'email', value: email }
  const { verificationId } = await send('POST', '/verification/password', { identifier, password })
  await send('POST', '/identification', { verificationId })
  let next: string | null = z.string().parse((await send('POST', '/submit')).redirectTo)
  for (let step = 0; next && step < 10; step += 1) {
    const from: string = next
    const location = (await visit(from)).headers.get('location')
    next = location && new URL(location, from).href
  }
}

// Rejects at once when the page fails, rather than when the sign-in times out.
const signIn = () =>
  new Promise<string>((resolve, reject) => {
    login(SERVER, (address) => {
      signInAt(address).catch(reject)
    }).then(resolve, reject)
  })

it('declares the app of a repository for an administrator only', async () => {
  await expect(register(root)).rejects.toThrow(/Sign in first/)

  expect(await signIn()).toMatch(/may not manage apps/)
  await expect(register(root)).rejects.toThrow(/may not manage apps/)
  expect(findApplication(await listApplications(api), id)).toBeUndefined()

  await grantAppsRole(api, email)
  expect(await signIn()).toBe(`Signed in: ${email}.`)
  expect(await whoami()).toContain(`${email} on ${SERVER}`)
  expect(await register(root)).toMatch(/is declared/)
  expect(await register(root)).toMatch(/was already declared/)

  const written = parseEnv(readFileSync(path.join(root, '.env'), 'utf8'))
  const app = findApplication(await listApplications(api), id)
  expect(written).toMatchObject({
    ...{ PORT: '3335', OIDC_ISSUER: `${env.LOGTO_ENDPOINT}/oidc`, OIDC_CLIENT_ID: app?.id },
    OIDC_CLIENT_SECRET: expect.stringMatching(/.{20}/),
  })
  expect(statSync(path.join(config, 'coreloom-auth/session.json')).mode & 0o777).toBe(0o600)

  const person = await findPerson(api, email)
  const roles = `/users/${person?.id}/roles`
  for (const role of await api.get(roles, z.array(z.object({ id: z.string() })))) {
    await api.send('DELETE', `${roles}/${role.id}`, undefined)
  }
  await expect(register(root)).rejects.toThrow(/may not manage apps/)

  expect(await logout()).toBe('Signed out.')
  await expect(whoami()).rejects.toThrow(/Sign in first/)
}, 60_000)

it('does everything with one command, from a repository that says nothing of Coreloom Auth', async () => {
  const project = path.join(root, 'project')
  const appId = `${id}-init`
  mkdirSync(path.join(project, 'apps/api'), { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd: project })
  writeFileSync(path.join(project, '.gitignore'), '.env\n')
  writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: appId }))
  const addresses = 'API_URL=http://localhost:3336\nAPP_URL=http://localhost:5177\n'
  writeFileSync(path.join(project, 'apps/api/.env'), addresses)
  const questions: string[] = []
  let failed: unknown
  const options = {
    ...{ url: undefined, defaultUrl: SERVER },
    ask: async (question: string, suggestion = '') => {
      questions.push(question)
      if (question.includes('logto:admin')) await grantAppsRole(api, email)
      return suggestion
    },
    open: (address: string) => {
      signInAt(address).catch((error) => {
        failed = error
      })
    },
  }
  try {
    expect(await init(path.join(project, 'apps/api'), options)).toMatch(/is declared/)
    expect(questions).toEqual([
      expect.stringContaining('Declare this app?'),
      expect.stringContaining(`pnpm logto:admin ${email}`),
    ])
    const app = findApplication(await listApplications(api), appId)
    const written = parseEnv(readFileSync(path.join(project, 'apps/api/.env'), 'utf8'))
    expect(written).toMatchObject({ OIDC_CLIENT_ID: app?.id, APP_URL: 'http://localhost:5177' })

    // Again, with nobody to answer.
    const again = await init(project, { ...options, ask: undefined })
    expect(again).toMatch(/was already declared/)
  } finally {
    const app = findApplication(await listApplications(api), appId)
    if (app) await api.send('DELETE', `/applications/${app.id}`, undefined)
  }
  expect(failed).toBeUndefined()
}, 60_000)
