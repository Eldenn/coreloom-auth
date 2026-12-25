import { createHash, randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'

/** The person the fake Logto signs in, without asking anything. */
export type FakePerson = {
  sub: string
  email?: string
  email_verified?: boolean
  name?: string
}

export type FakeLogto = {
  issuer: string
  clientId: string
  clientSecret: string
  /** The next visits to the sign-in page are theirs; `null` cancels the sign-in. */
  person: FakePerson | null
  /** The session of each sign-in, in order: what `logoutToken` can name. */
  sessions: { sub: string; sid: string }[]
  /** Signs any claims, to test what a service refuses. */
  sign: (claims: Record<string, unknown>) => Promise<string>
  /** What Logto sends when a person signs out of another service. */
  logoutToken: (sub: string, sid?: string) => Promise<string>
  close: () => Promise<void>
}

type Grant = { person: FakePerson; sid: string; nonce: string; challenge: string }

async function readForm(request: IncomingMessage): Promise<URLSearchParams> {
  const chunks: Uint8Array[] = []
  for await (const chunk of request) chunks.push(chunk)
  return new URLSearchParams(Buffer.concat(chunks).toString())
}

function json(response: ServerResponse, body: unknown, status = 200): void {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
}

/**
 * An OpenID Connect provider on this machine, so that a service can test its sign-in without
 * Docker. For tests only: it accepts everyone.
 */
export async function startFakeLogto(): Promise<FakeLogto> {
  const clientId = 'service'
  const clientSecret = 'service-secret'
  const { publicKey, privateKey } = await generateKeyPair('ES384')
  const key = { ...(await exportJWK(publicKey)), alg: 'ES384', kid: 'fake', use: 'sig' }
  const grants = new Map<string, Grant>()
  const server = createServer()
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('No port to listen on')
  const issuer = `http://127.0.0.1:${address.port}/oidc`

  const sign = (claims: Record<string, unknown>) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES384', kid: 'fake' })
      .setIssuer(issuer)
      .setAudience(clientId)
      .setIssuedAt()
      .setExpirationTime('5 minutes')
      .sign(privateKey)

  const fake: FakeLogto = {
    issuer,
    clientId,
    clientSecret,
    person: { sub: 'ada', email: 'ada@coreloom.test', email_verified: true, name: 'Ada' },
    sessions: [],
    sign,
    logoutToken: (sub, sid) =>
      sign({
        sub,
        jti: randomUUID(),
        events: { 'http://schemas.openid.net/event/backchannel-logout': {} },
        ...(sid === undefined ? {} : { sid }),
      }),
    close: () =>
      new Promise((resolve, reject) => {
        server.closeAllConnections()
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }

  const authorize = (query: URLSearchParams, response: ServerResponse) => {
    const back = new URL(query.get('redirect_uri') ?? '')
    back.searchParams.set('state', query.get('state') ?? '')
    back.searchParams.set('iss', issuer)
    if (fake.person) {
      const code = randomUUID()
      const sid = randomUUID()
      fake.sessions.push({ sub: fake.person.sub, sid })
      grants.set(code, {
        person: fake.person,
        sid,
        nonce: query.get('nonce') ?? '',
        challenge: query.get('code_challenge') ?? '',
      })
      back.searchParams.set('code', code)
    } else {
      back.searchParams.set('error', 'access_denied')
    }
    response.writeHead(303, { location: back.href }).end()
  }

  const exchange = async (request: IncomingMessage, response: ServerResponse) => {
    const form = await readForm(request)
    const code = form.get('code') ?? ''
    const grant = grants.get(code)
    grants.delete(code)
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url')
    const [, encoded = ''] = request.headers.authorization?.split(' ') ?? []
    // OAuth 2 encodes each part before joining them.
    const credentials = decodeURIComponent(Buffer.from(encoded, 'base64').toString())
    if (credentials !== `${clientId}:${clientSecret}`) {
      return json(response, { error: 'invalid_client' }, 401)
    }
    if (grant?.challenge !== challenge) return json(response, { error: 'invalid_grant' }, 400)
    const { person, sid, nonce } = grant
    json(response, {
      access_token: randomUUID(),
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: await sign({ ...person, sid, nonce }),
    })
  }

  server.on('request', (request, response) => {
    const url = new URL(request.url ?? '/', issuer)
    switch (url.pathname) {
      case '/oidc/.well-known/openid-configuration':
        return json(response, {
          issuer,
          authorization_endpoint: `${issuer}/auth`,
          token_endpoint: `${issuer}/token`,
          jwks_uri: `${issuer}/jwks`,
          end_session_endpoint: `${issuer}/session/end`,
          response_types_supported: ['code'],
          id_token_signing_alg_values_supported: ['ES384'],
        })
      case '/oidc/jwks':
        return json(response, { keys: [key] })
      case '/oidc/auth':
        return authorize(url.searchParams, response)
      case '/oidc/token':
        return void exchange(request, response)
      default:
        return json(response, { error: 'not_found' }, 404)
    }
  })
  return fake
}
