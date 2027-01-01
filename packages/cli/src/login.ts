import { once } from 'node:events'
import { createServer } from 'node:http'
import * as oidc from 'openid-client'
import { readConfiguration } from './server.ts'
import { discover, missingRole, saveSession } from './session.ts'

const LOGIN_TIMEOUT_MS = 5 * 60_000
const page = (en: string, fr: string) =>
  `<!doctype html><html lang="en"><meta charset="utf-8"><title>Coreloom Auth</title><p>${en}</p><p lang="fr">${fr}</p></html>`
const DONE = page(
  'You can close this page and go back to your terminal.',
  'Vous pouvez fermer cette page et revenir à votre terminal.',
)
const FAILED = page(
  'The sign-in did not work: your terminal says why.',
  'La connexion n’a pas abouti : votre terminal dit pourquoi.',
)

type Return = { url: URL; finish: (page: string) => void }

/** Waits on this machine for the browser to come back from Logto. */
export async function listenForReturn(state: string) {
  const server = createServer()
  // Browsers open connections ahead and leave them idle: they must not keep the command running.
  server.on('connection', (socket) => socket.unref())
  const signal = AbortSignal.timeout(LOGIN_TIMEOUT_MS)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('No free port to sign in')
  const redirectUri = `http://127.0.0.1:${address.port}/callback`

  const returned = new Promise<Return>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Nobody signed in: try again.')))
    server.on('request', (request, response) => {
      const url = new URL(request.url ?? '/', redirectUri)
      // Any page can call this port: only the answer to this very sign-in counts.
      if (url.pathname !== '/callback' || url.searchParams.get('state') !== state) {
        response.writeHead(404).end()
        return
      }
      const finish = (body: string) =>
        response
          .writeHead(200, { 'content-type': 'text/html; charset=utf-8', connection: 'close' })
          .end(body)
      resolve({ url, finish })
    })
  })
  const close = () => server.close()
  return { redirectUri, returned, close }
}

/** Signs in through the browser, and keeps the sign-in for the next commands. */
export async function login(url: string, open: (page: string) => void): Promise<string> {
  const server = await readConfiguration(url)
  const configuration = await discover(server)
  const [state, verifier] = [oidc.randomState(), oidc.randomPKCECodeVerifier()]
  const { redirectUri, returned, close } = await listenForReturn(state)
  try {
    const { resource, scope } = server
    const address = oidc.buildAuthorizationUrl(configuration, {
      ...{ redirect_uri: redirectUri, state, resource },
      scope: `openid email offline_access ${scope}`,
      // Logto gives no refresh token without it.
      prompt: 'consent',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
    }).href
    console.log(`Sign in with your browser: ${address}`)
    open(address)

    const { url: callback, finish } = await returned
    try {
      const tokens = await oidc.authorizationCodeGrant(
        configuration,
        callback,
        { expectedState: state, pkceCodeVerifier: verifier, idTokenExpected: true },
        { resource },
      )
      const claims = tokens.claims()
      if (!tokens.refresh_token || !claims) throw new Error('Logto gave an incomplete sign-in.')
      const who = typeof claims.email === 'string' ? claims.email : claims.sub
      await saveSession({ url, ...server, refreshToken: tokens.refresh_token, who })
      finish(DONE)
      const mayManageApps = (tokens.scope ?? '').split(' ').includes(scope)
      return mayManageApps ? `Signed in: ${who}.` : `Signed in. ${missingRole(who)}`
    } catch (error) {
      finish(FAILED)
      throw error
    }
  } finally {
    close()
  }
}
