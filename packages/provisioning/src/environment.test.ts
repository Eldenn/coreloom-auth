import { describe, expect, it } from 'vitest'
import { readEnvironment } from './environment.ts'
import { SETTINGS } from './testing/settings.ts'

describe('readEnvironment', () => {
  it('converts the values and drops a trailing slash', () => {
    const env = readEnvironment({ ...SETTINGS, CREW_API_URL: 'https://api.crew.test/' })
    expect(env.SMTP_PORT).toBe(1025)
    expect(env.SMTP_SECURE).toBe(false)
    expect(env.CREW_API_URL).toBe('https://api.crew.test')
  })

  it('names every variable that is missing, empty or invalid', () => {
    const read = () =>
      readEnvironment({ ...SETTINGS, SMTP_HOST: '', CREW_WEB_URL: 'javascript:alert(1)' })
    expect(read).toThrow(/SMTP_HOST/)
    expect(read).toThrow(/CREW_WEB_URL/)
  })

  it('refuses an SMTP user without a password', () => {
    expect(() => readEnvironment({ ...SETTINGS, SMTP_USER: 'me', SMTP_PASSWORD: '' })).toThrow(
      /go together/,
    )
  })
})
