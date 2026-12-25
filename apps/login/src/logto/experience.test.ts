import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '@/messages'
import { errorText, isSessionLost } from './errors'
import { confirmCode, LogtoError, signIn } from './experience'

const answers: Response[] = []
const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => {
  return answers.shift() ?? new Response(null, { status: 204 })
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => {
  answers.length = 0
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('document', { documentElement: { lang: 'fr' } })
})
afterEach(() => vi.unstubAllGlobals())

describe('signIn', () => {
  it('returns where to go, and asks Logto to answer in the language of the page', async () => {
    answers.push(new Response(null, { status: 204 }), json({ verificationId: 'v' }))
    answers.push(new Response(null, { status: 204 }), json({ redirectTo: 'https://crew.test' }))
    expect(await signIn('a@b.test', 'secret')).toBe('https://crew.test')
    expect(fetchMock.mock.calls[0]?.[1].headers).toMatchObject({ 'accept-language': 'fr' })
  })

  it('reports a proxy error that is not JSON', async () => {
    answers.push(new Response('<html>', { status: 502 }))
    await expect(signIn('a@b.test', 'secret')).rejects.toMatchObject({ code: 'http.502' })
  })
})

describe('confirmCode', () => {
  it('takes a missing password as the next step of a registration only', async () => {
    const missing = () => [
      json({ verificationId: 'v' }),
      json({ code: 'user.missing_profile' }, 422),
    ]
    answers.push(...missing())
    await expect(confirmCode('Register', 'a@b.test', 's', '1')).resolves.toBeUndefined()
    answers.push(...missing())
    await expect(confirmCode('ForgotPassword', 'a@b.test', 's', '1')).rejects.toThrow(LogtoError)
  })
})

describe('errors', () => {
  it('says the same thing whether the account or the password is wrong', () => {
    const texts = ['user.user_not_exist', 'session.invalid_credentials'].map((code) =>
      errorText(new LogtoError(code), MESSAGES.en),
    )
    expect(new Set(texts)).toEqual(new Set([MESSAGES.en.errors.credentials]))
  })

  it('tells a lost session from any other failure', () => {
    expect(isSessionLost(new LogtoError('session.not_found'))).toBe(true)
    expect(isSessionLost(new TypeError('network'))).toBe(false)
  })
})
