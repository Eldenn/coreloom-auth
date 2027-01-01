import {
  createLocalJWKSet,
  errors,
  exportJWK,
  generateKeyPair,
  type JWTVerifyGetKey,
  SignJWT,
} from 'jose'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { APPS_RESOURCE, APPS_SCOPE, grantAppsRole, nameServer, prepareCli } from './apps-access.ts'
import { createAppsServer } from './apps-server.ts'
import { readEnvironment } from './environment.ts'
import { APPS_SERVER_ID, declaredServices } from './services.ts'
import { fakeLogto } from './testing/fake-logto.ts'
import { SETTINGS } from './testing/settings.ts'

const ISSUER = 'http://localhost:3001/oidc'
const APP = { name: 'Notes', apiUrl: 'http://localhost:3335', webUrl: 'http://localhost:5175' }

const { privateKey, publicKey } = await generateKeyPair('ES384')
const stranger = await generateKeyPair('ES384')

let logto = fakeLogto()
const logtoKeys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'ES384' }] })
let keys: JWTVerifyGetKey = logtoKeys
const server = createAppsServer({
  issuer: ISSUER,
  clientId: 'cli',
  keys: (header, token) => keys(header, token),
  hostFromLogto: 'host.docker.internal',
  connect: async () => logto.api,
})
let address = ''

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const bound = server.address()
  if (bound === null || typeof bound === 'string') throw new Error('The server has no port')
  address = `http://127.0.0.1:${bound.port}`
})
afterAll(() => server.close())
beforeEach(() => {
  logto = fakeLogto()
  keys = logtoKeys
})

type Claims = { issuer?: string; audience?: string; client?: string; scope?: string; exp?: string }
const tokenWith = (claims: Claims = {}, key = privateKey) =>
  new SignJWT({ client_id: claims.client ?? 'cli', scope: claims.scope ?? APPS_SCOPE })
    .setProtectedHeader({ alg: 'ES384' })
    .setSubject('ada')
    .setIssuer(claims.issuer ?? ISSUER)
    .setAudience(claims.audience ?? APPS_RESOURCE)
    .setExpirationTime(claims.exp ?? '5m')
    .sign(key)

const put = (id: string, token: string | undefined, body: unknown = APP) =>
  fetch(`${address}/v1/apps/${id}`, {
    method: 'PUT',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

describe('the server of the command', () => {
  it('says where to sign in', async () => {
    const response = await fetch(`${address}/v1/configuration`)
    expect(await response.json()).toEqual({
      ...{ issuer: ISSUER, clientId: 'cli', resource: APPS_RESOURCE, scope: APPS_SCOPE },
    })
  })

  it('declares an app once, and gives its credentials each time', async () => {
    const token = await tokenWith()
    const credentials = { issuer: ISSUER, clientId: 'app-0', clientSecret: 'current' }
    expect(await (await put('notes', token)).json()).toEqual({ changed: true, ...credentials })
    expect(await (await put('notes', token)).json()).toEqual({ changed: false, ...credentials })
    expect(logto.state.applications).toHaveLength(1)
    expect(logto.state.applications[0]).toMatchObject({
      name: 'Notes',
      oidcClientMetadata: {
        redirectUris: ['http://localhost:3335/auth/callback'],
        postLogoutRedirectUris: ['http://localhost:5175'],
        backchannelLogoutUri: 'http://host.docker.internal:3335/auth/backchannel-logout',
      },
    })
  })

  it.each([
    ['nobody', async () => undefined, 401],
    ['a token signed by someone else', () => tokenWith({}, stranger.privateKey), 401],
    ['an expired token', () => tokenWith({ exp: '-1m' }), 401],
    ['the token of another Logto', () => tokenWith({ issuer: 'https://evil.test/oidc' }), 401],
    ['a token for another resource', () => tokenWith({ audience: 'https://other.test' }), 401],
    ['a token given to another app', () => tokenWith({ client: 'crew' }), 401],
    ['someone without the role', () => tokenWith({ scope: '' }), 403],
  ])('refuses %s', async (_who, token, status) => {
    expect((await put('notes', await token())).status).toBe(status)
    expect(logto.writes).toEqual([])
  })

  it.each([
    ['an address that is not one', { ...APP, apiUrl: 'javascript:alert(1)' }, 422],
    ['a missing name', { ...APP, name: '' }, 422],
    ['something else than JSON', 'nope', 400],
    ['a body that is too large', { ...APP, name: 'a'.repeat(20_000) }, 413],
  ])('refuses %s', async (_what, body, status) => {
    expect((await put('notes', await tokenWith(), body)).status).toBe(status)
    expect(logto.writes).toEqual([])
  })

  it('does not blame the sign-in when Logto does not give its keys', async () => {
    keys = async () => {
      throw new errors.JOSEError('Expected 200 OK from the JSON Web Key Set HTTP response')
    }
    expect((await put('notes', await tokenWith())).status).toBe(500)
    expect(logto.writes).toEqual([])
  })

  it.each(['localhost', '127.0.0.1', '[::1]'])('tells Logto how to reach %s', async (host) => {
    await put('notes', await tokenWith(), { ...APP, apiUrl: `http://${host}:3335` })
    expect(logto.state.applications[0]).toMatchObject({
      oidcClientMetadata: {
        backchannelLogoutUri: 'http://host.docker.internal:3335/auth/backchannel-logout',
      },
    })
  })

  it.each([
    'coreloom-cli',
    ...declaredServices(readEnvironment(SETTINGS)).map(({ key }) => key),
  ])('never touches "%s", which is declared here', async (key) => {
    expect((await put(key, await tokenWith())).status).toBe(409)
    expect(logto.writes).toEqual([])
  })
})

describe('the access of the command', () => {
  it('names the server once', async () => {
    const server = { id: APPS_SERVER_ID, name: 'Coreloom provisioning', type: 'MachineToMachine' }
    logto = fakeLogto({ applications: [{ ...server, customData: {} }] })
    await nameServer(logto.api)
    await nameServer(logto.api)
    expect(logto.writes).toEqual([`PATCH /applications/${APPS_SERVER_ID}`])
    expect(logto.state.applications[0]).toMatchObject({ name: 'Coreloom apps server' })
  })

  it('is prepared once', async () => {
    expect(await prepareCli(logto.api)).toBe('app-0')
    logto.writes.length = 0
    expect(await prepareCli(logto.api)).toBe('app-0')
    expect(logto.writes).toEqual([])
    expect(logto.state.roles).toMatchObject([{ type: 'User', scopeIds: ['scope'] }])
  })

  it('goes to one person, by email', async () => {
    await expect(grantAppsRole(logto.api, 'ada@coreloom.test')).rejects.toThrow(/logto:up/)
    await prepareCli(logto.api)
    await expect(grantAppsRole(logto.api, 'ada@coreloom.test')).rejects.toThrow(/Nobody/)
    await logto.api.send('POST', '/users', { primaryEmail: 'ada@coreloom.test' })
    await grantAppsRole(logto.api, 'ada@coreloom.test')
    await grantAppsRole(logto.api, 'ada@coreloom.test')
    expect(logto.state.userRoles).toEqual([{ id: 'role-0' }])
  })
})
