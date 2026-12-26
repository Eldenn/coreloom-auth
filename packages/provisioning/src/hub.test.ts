import { describe, expect, it } from 'vitest'
import { queriesOf } from './access.ts'
import { ACCESS_SQL } from './access-sql.ts'
import { readInstallation } from './environment.ts'
import { applicationFor } from './hub.ts'
import { savePerson } from './people.ts'
import { fakeLogto } from './testing/fake-logto.ts'

const INSTALLATION = {
  APP_URL: 'http://auth.coreloom.localhost',
  DB_URL: 'postgres://logto@postgres/logto',
  LOGTO_ENDPOINT: 'http://logto:3001',
  LOGTO_M2M_APP_SECRET: 'a'.repeat(64),
}

describe('readInstallation', () => {
  it('does without a mail server, given as empty settings', () => {
    expect(readInstallation({ ...INSTALLATION, SMTP_HOST: '', SMTP_PORT: '' }).mail).toBeUndefined()
  })

  it.each([
    ['', 587, false],
    ['465', 465, true],
  ])('works out how to reach the mail server on port "%s"', (port, SMTP_PORT, SMTP_SECURE) => {
    const smtp = { SMTP_HOST: 'mail.test', SMTP_FROM: 'a@mail.test', SMTP_USER: '' }
    const { mail } = readInstallation({ ...INSTALLATION, ...smtp, SMTP_PORT: port })
    expect(mail).toMatchObject({ SMTP_PORT, SMTP_SECURE })
  })

  it('names what a mail server misses', () => {
    expect(() => readInstallation({ ...INSTALLATION, SMTP_HOST: 'mail.test' })).toThrow(/SMTP_FROM/)
  })
})

it('declares an app at its own address, and calls it through the relay', () => {
  const app = {
    ...{ id: 'coreloom-notes', name: 'Notes', url: 'http://notes.coreloom.localhost:8480' },
    ...{ callback: '/auth/callback', backchannelLogout: '/auth/backchannel-logout' },
  }
  expect(applicationFor(app)).toMatchObject({
    key: 'coreloom-notes',
    redirectUris: ['http://notes.coreloom.localhost:8480/auth/callback'],
    // With and without the final slash: Logto wants the exact address an app comes back to.
    postLogoutRedirectUris: [
      'http://notes.coreloom.localhost:8480',
      'http://notes.coreloom.localhost:8480/',
    ],
    backchannelLogoutUri: 'http://127.0.0.1:3003/notes/auth/backchannel-logout',
  })
})

it('sends the values of the access apart from its statements', () => {
  const queries = queriesOf(ACCESS_SQL, { app: 'the-app', secret: "it's", internal: 'internal' })
  expect(queries).toHaveLength(3)
  expect(queries[1]?.values).toEqual(['the-app', "it's"])
  expect(queries.map(({ text }) => text).join()).not.toMatch(/:'|it's/)
})

describe('savePerson', () => {
  const ada = { email: 'ada@coreloom.test', password: 'correct-Horse-battery-9' }

  it('creates an account, then changes its password', async () => {
    const { api, state } = fakeLogto()
    expect(await savePerson(api, ada)).toEqual({ ok: true, id: 'user-0', created: true })
    const next = { ...ada, password: 'another-Horse-battery-7' }
    expect(await savePerson(api, next)).toEqual({ ok: true, id: 'user-0', created: false })
    expect(state.users).toEqual([
      { id: 'user-0', primaryEmail: ada.email, password: next.password },
    ])
  })

  it('refuses a password that the sign-in page would refuse', async () => {
    const { api, writes } = fakeLogto()
    expect(await savePerson(api, { ...ada, password: 'ada' })).toMatchObject({
      ok: false,
      rules: ['min-length', 'character-types'],
    })
    expect(writes).toEqual([])
  })
})
