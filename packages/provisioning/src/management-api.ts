import { z } from 'zod'
import type { LogtoAccess } from './environment.ts'

export type ManagementApi = {
  get: <Output>(path: string, output: z.ZodType<Output>) => Promise<Output>
  send: (method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body: unknown) => Promise<void>
}

// The name of the Management API in a self-hosted Logto, whatever its address: nothing is sent there.
const MANAGEMENT_RESOURCE = 'https://default.logto.app/api'
const REQUEST_TIMEOUT_MS = 30_000

async function answerOf(response: Response, request: string): Promise<Response> {
  if (response.ok) return response
  throw new Error(`${request} answered ${response.status}: ${await response.text()}`)
}

async function fetchToken(env: LogtoAccess): Promise<string> {
  const url = `${env.LOGTO_ENDPOINT}/oidc/token`
  const credentials = `${env.LOGTO_M2M_APP_ID}:${env.LOGTO_M2M_APP_SECRET}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(credentials).toString('base64')}` },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      resource: MANAGEMENT_RESOURCE,
      scope: 'all',
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const answer = await answerOf(response, `POST ${url}`)
  return z.object({ access_token: z.string() }).parse(await answer.json()).access_token
}

export async function connect(env: LogtoAccess): Promise<ManagementApi> {
  const token = await fetchToken(env)

  const call = async (method: string, path: string, body?: unknown): Promise<Response> => {
    const response = await fetch(`${env.LOGTO_ENDPOINT}/api${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    return answerOf(response, `${method} ${path}`)
  }

  return {
    get: async (path, output) => output.parse(await (await call('GET', path)).json()),
    send: async (method, path, body) => {
      await call(method, path, body)
    },
  }
}
