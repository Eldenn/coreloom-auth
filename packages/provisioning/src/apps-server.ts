// What the coreloom-auth command talks to: it declares apps for the people who hold the role of
// apps-access.ts, so that no repository needs the key of Logto's Management API.
import { createServer, type IncomingMessage, type Server } from 'node:http'
import { errors, type JWTVerifyGetKey, jwtVerify } from 'jose'
import { z } from 'zod'
import { APPS_RESOURCE, APPS_SCOPE } from './apps-access.ts'
import { credentialsOf } from './credentials.ts'
import { webUrl } from './environment.ts'
import type { ManagementApi } from './management-api.ts'
import { listApplications, planService } from './plan.ts'
import { applicationAt } from './services.ts'

const MAX_BODY_BYTES = 16_384
const APP_PATH = /^\/v1\/apps\/([a-z][a-z0-9-]{0,63})$/

const appInput = z.object({ name: z.string().min(1).max(128), apiUrl: webUrl, webUrl })

export type AppsServerOptions = {
  issuer: string
  /** The application of the command: a token given to any other one is refused. */
  clientId: string
  keys: JWTVerifyGetKey
  hostFromLogto: string
  /** A new access each time: the one of Logto expires. */
  connect: () => Promise<ManagementApi>
}

class Refusal extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function checkAccess(request: IncomingMessage, options: AppsServerOptions): Promise<void> {
  const [, token] = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '') ?? []
  if (!token) throw new Refusal(401, 'Sign in first.')
  const { issuer, clientId, keys } = options
  const { payload } = await jwtVerify(token, keys, {
    issuer,
    audience: APPS_RESOURCE,
    requiredClaims: ['exp', 'sub'],
  }).catch((error: unknown) => {
    // Anything else is Logto that does not give its keys, not a bad token.
    const isRefused =
      error instanceof errors.JOSEError &&
      !['ERR_JWKS_TIMEOUT', 'ERR_JWKS_INVALID', 'ERR_JOSE_GENERIC'].includes(error.code)
    throw isRefused ? new Refusal(401, 'This sign-in is not valid any more.') : error
  })
  if (payload.client_id !== clientId) throw new Refusal(401, 'This sign-in is for another app.')
  if (
    !String(payload.scope ?? '')
      .split(' ')
      .includes(APPS_SCOPE)
  ) {
    throw new Refusal(403, 'This account may not manage apps.')
  }
}

async function readBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Refusal(413, 'The request is too large.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Refusal(400, 'The request is not JSON.')
  }
}

/** From its container, Logto does not reach this machine at `localhost`. */
function seenFromLogto(url: string, hostFromLogto: string): string {
  const address = new URL(url)
  if (!['localhost', '127.0.0.1', '[::1]'].includes(address.hostname)) return url
  address.hostname = hostFromLogto
  return address.href.replace(/\/+$/, '')
}

async function declareApp(key: string, body: unknown, options: AppsServerOptions) {
  const input = appInput.safeParse(body)
  if (!input.success) throw new Refusal(422, z.prettifyError(input.error))
  const { name, apiUrl } = input.data
  const app = applicationAt({
    ...{ key, name, apiUrl, webUrl: input.data.webUrl },
    description: 'Declared with the coreloom-auth command.',
    internalApiUrl: seenFromLogto(apiUrl, options.hostFromLogto),
  })
  const api = await options.connect()
  const applications = await listApplications(api)
  const taken = applications.find(({ customData }) => customData.coreloomService === key)
  if (taken && taken.type !== 'Traditional') throw new Refusal(409, `"${key}" is reserved.`)
  const changes = planService(api, applications, app)
  for (const change of changes) await change.apply()
  return {
    changed: changes.length > 0,
    issuer: options.issuer,
    ...(await credentialsOf(api, key)),
  }
}

async function answer(request: IncomingMessage, options: AppsServerOptions): Promise<unknown> {
  const path = request.url ?? '/'
  if (request.method === 'GET' && path === '/v1/configuration') {
    const { issuer, clientId } = options
    return { issuer, clientId, resource: APPS_RESOURCE, scope: APPS_SCOPE }
  }
  const [, key] = APP_PATH.exec(path) ?? []
  if (request.method !== 'PUT' || !key) throw new Refusal(404, 'There is nothing here.')
  await checkAccess(request, options)
  return declareApp(key, await readBody(request), options)
}

export function createAppsServer(options: AppsServerOptions): Server {
  return createServer(async (request, response) => {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, {
        'content-type': 'application/json',
        'cache-control': 'no-store',
      })
      response.end(JSON.stringify(body))
    }
    try {
      send(200, await answer(request, options))
    } catch (error) {
      if (error instanceof Refusal) return send(error.status, { error: error.message })
      console.error(error instanceof Error ? error.message : error)
      send(500, { error: 'Something went wrong: see the logs of the service "apps".' })
    }
  })
}
