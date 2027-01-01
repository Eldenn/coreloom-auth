import { z } from 'zod'

const REQUEST_TIMEOUT_MS = 30_000

const configurationOutput = z.object({
  issuer: z.url(),
  clientId: z.string(),
  resource: z.string(),
  scope: z.string(),
})
export type ServerConfiguration = z.infer<typeof configurationOutput>

const credentialsOutput = z.object({
  changed: z.boolean(),
  issuer: z.string(),
  clientId: z.string(),
  clientSecret: z.string(),
})
export type Credentials = z.infer<typeof credentialsOutput>

export function isLoopback(url: URL): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
}

/** Refuses to send a token over a network in clear. */
export function safeUrl(address: string): URL {
  const url = URL.canParse(address) ? new URL(address) : undefined
  if (url?.protocol === 'https:' || (url?.protocol === 'http:' && isLoopback(url))) return url
  throw new Error(`${address} must start with https://, or be on this machine.`)
}

async function call<Output>(
  url: URL,
  init: RequestInit,
  output: z.ZodType<Output>,
): Promise<Output> {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (cause) {
    throw new Error(`${url.origin} does not answer: is Coreloom Auth running?`, { cause })
  }
  const body: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const refusal = z.object({ error: z.string() }).safeParse(body)
    throw new Error(refusal.success ? refusal.data.error : `${url} answered ${response.status}.`)
  }
  const result = output.safeParse(body)
  if (!result.success) throw new Error(`${url.origin} is not the server of this command.`)
  return result.data
}

export function readConfiguration(url: string): Promise<ServerConfiguration> {
  return call(new URL('/v1/configuration', safeUrl(url)), {}, configurationOutput)
}

export type App = { id: string; name: string; apiUrl: string; webUrl: string }

export function declareApp(url: string, token: string, { id, ...app }: App): Promise<Credentials> {
  return call(
    new URL(`/v1/apps/${id}`, safeUrl(url)),
    {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(app),
    },
    credentialsOutput,
  )
}
