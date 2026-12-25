import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { AccountConflict, type CoreloomAuthConfig } from '../src/index.ts'
import { type FakeLogto, startFakeLogto } from '../src/testing.ts'
import { Browser } from './browser.ts'
import { startService } from './service.ts'

const API = 'http://127.0.0.1:43334'
const WEB = 'http://127.0.0.1:45174'

let logto: FakeLogto
let closeService: (() => Promise<void>) | undefined

async function start(signIn?: CoreloomAuthConfig['signIn']) {
  const { issuer, clientId, clientSecret } = logto
  const service = await startService({
    issuer,
    clientId,
    clientSecret,
    apiUrl: API,
    webUrl: WEB,
    ...(signIn ? { signIn } : {}),
  })
  closeService = service.close
}

beforeEach(async () => {
  logto = await startFakeLogto()
})
afterEach(async () => {
  await closeService?.()
  closeService = undefined
  await logto.close()
})

const signIn = (browser: Browser, query = '') => browser.follow(`${API}/auth/login${query}`, WEB)
const isSignedIn = async (browser: Browser) => (await browser.open(`${API}/auth/me`)).status === 200
const closeSessions = (token: string) =>
  fetch(`${API}/auth/backchannel-logout`, {
    method: 'POST',
    body: new URLSearchParams({ logout_token: token }),
  })
describe('sign-in', () => {
  it('opens a session and returns to the page people came from', async () => {
    await start()
    const browser = new Browser()
    expect(await signIn(browser, '?return_to=/boards/7%3Fview%3Dlist')).toBe(
      `${WEB}/boards/7?view=list`,
    )
    expect(await (await browser.open(`${API}/auth/me`)).json()).toEqual({
      logtoId: 'ada',
      email: 'ada@coreloom.test',
      emailVerified: true,
      name: 'Ada',
    })
  })

  it.each([
    '//evil.test',
    'https://evil.test',
    '/\\evil.test',
    '/\t/evil.test',
  ])('never leaves the service: %j', async (target) => {
    await start()
    const landed = await signIn(new Browser(), `?return_to=${encodeURIComponent(target)}`)
    expect(new URL(landed).origin).toBe(WEB)
  })

  it('asks Logto for the screen the link is about', async () => {
    await start()
    const { headers } = await new Browser().open(`${API}/auth/login?screen=register`)
    const url = new URL(headers.get('location') ?? '')
    expect(url.searchParams.get('first_screen')).toBe('register')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
  })

  it('refuses an answer this browser did not ask for', async () => {
    await start()
    const attacker = new Browser()
    const url = (await attacker.open(`${API}/auth/login`)).headers.get('location') ?? ''
    const callback = await attacker.follow(url, `${API}/auth/callback`)
    const victim = new Browser()
    expect(await victim.follow(callback, WEB)).toBe(`${WEB}/?auth_error=expired`)
    expect(await isSignedIn(victim)).toBe(false)
  })

  it('finishes the sign-in of each tab', async () => {
    await start()
    const browser = new Browser()
    const first = (await browser.open(`${API}/auth/login?return_to=/a`)).headers.get('location')
    const second = (await browser.open(`${API}/auth/login?return_to=/b`)).headers.get('location')
    const callback = await browser.follow(first ?? '', `${API}/auth/callback`)
    expect(second).not.toBe(first)
    expect(await browser.follow(callback, WEB)).toBe(`${WEB}/a`)
  })

  it('tells the page why it failed', async () => {
    await start(() => Promise.reject(new AccountConflict()))
    expect(await signIn(new Browser(), '?return_to=/x')).toBe(`${WEB}/x?auth_error=email_in_use`)
    logto.person = null
    expect(await signIn(new Browser())).toBe(`${WEB}/?auth_error=cancelled`)
  })
})

describe('sign-out', () => {
  it('closes the session here, then leads to the sign-out of Logto', async () => {
    await start()
    const browser = new Browser()
    await signIn(browser)
    const answer = await browser.open(`${API}/auth/logout`, { method: 'POST' })
    const { redirectTo } = z.object({ redirectTo: z.string() }).parse(await answer.json())
    expect(redirectTo).toContain(`${logto.issuer}/session/end`)
    expect(new URL(redirectTo).searchParams.get('post_logout_redirect_uri')).toBe(WEB)
    expect(await isSignedIn(browser)).toBe(false)
  })

  it('closes only the session Logto names', async () => {
    await start()
    const [laptop, phone] = [new Browser(), new Browser()]
    await signIn(laptop)
    await signIn(phone)
    const [, onPhone] = logto.sessions
    const answer = await closeSessions(await logto.logoutToken('ada', onPhone?.sid))
    expect(answer.status).toBe(204)
    expect(await isSignedIn(laptop)).toBe(true)
    expect(await isSignedIn(phone)).toBe(false)
  })

  it('closes every session of a person when Logto names none', async () => {
    await start()
    const [laptop, phone, other] = [new Browser(), new Browser(), new Browser()]
    await signIn(laptop)
    await signIn(phone)
    logto.person = { sub: 'grace' }
    await signIn(other)
    await closeSessions(await logto.logoutToken('ada'))
    expect(await isSignedIn(laptop)).toBe(false)
    expect(await isSignedIn(phone)).toBe(false)
    expect(await isSignedIn(other)).toBe(true)
  })

  it('ignores a request Logto did not make', async () => {
    await start()
    const browser = new Browser()
    await signIn(browser)
    const events = { 'http://schemas.openid.net/event/backchannel-logout': {} }
    const stranger = await startFakeLogto()
    const tokens = [
      'nonsense',
      await stranger.logoutToken('ada'),
      await logto.sign({ sub: 'ada', jti: '1' }),
      await logto.sign({ sub: 'ada', jti: '1', events: {} }),
      await logto.sign({ sub: 'ada', jti: '1', events, nonce: 'n' }),
    ]
    await stranger.close()
    for (const token of tokens) expect((await closeSessions(token)).status).toBe(400)
    expect(await isSignedIn(browser)).toBe(true)
  })
})

describe('without what it needs', () => {
  it('refuses to start with sessions it could not close', async () => {
    const { issuer, clientId, clientSecret } = logto
    const service = startService({
      ...{ issuer, clientId, clientSecret, apiUrl: API, webUrl: WEB },
      sessionStore: 'cookie',
    })
    await expect(service).rejects.toThrow(/redis, database or memory/)
  })
})
