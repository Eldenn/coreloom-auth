// Run by test-hub.sh, twice: the second time, the accounts are still there.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { request } from 'node:http'
import { text } from 'node:stream/consumers'

const AUTH = process.env.APP_URL
const NOTES = AUTH.replace('auth.', 'notes.')
const EMAIL = 'ada@coreloom.test'
const PASSWORD = 'correct-Horse-battery-9'

function compose(args, input) {
  const { status, stdout, stderr } = spawnSync('docker', ['compose', ...args], {
    input,
    encoding: 'utf8',
  })
  if (status !== 0) throw new Error(`docker compose ${args.join(' ')}: ${stderr}`)
  return stdout
}
const accounts = (command, input) =>
  JSON.parse(
    compose(['exec', '-T', 'accounts', 'coreloom-accounts', command], JSON.stringify(input)),
  )

/** A browser reduced to its cookies: it goes to this machine for any *.localhost. */
function browser() {
  const cookies = new Map()
  return async function visit(url, { method = 'GET', body, headers = {} } = {}) {
    const lookup = (_host, _options, done) => done(null, [{ address: '127.0.0.1', family: 4 }])
    const cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    const response = await new Promise((resolve, reject) => {
      const sent = body && typeof body === 'object' ? JSON.stringify(body) : body
      const type = typeof body === 'object' ? { 'content-type': 'application/json' } : {}
      request(
        new URL(url, AUTH),
        { lookup, method, headers: { cookie, ...type, ...headers } },
        resolve,
      )
        .on('error', reject)
        .end(sent)
    })
    for (const line of response.headers['set-cookie'] ?? []) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line)
      if (value === '') cookies.delete(name)
      else cookies.set(name, value)
    }
    const answer = await text(response)
    return { status: response.statusCode, location: response.headers.location, body: answer }
  }
}

const app = {
  ...{ id: 'coreloom-notes', name: 'Notes', url: NOTES },
  ...{ callback: '/auth/callback', backchannelLogout: '/auth/backchannel-logout' },
}
const { clientId, clientSecret } = accounts('declare', app)
assert.deepEqual(accounts('declare', app), { clientId, clientSecret }, 'the same ones every time')

const weak = accounts('save-person', { email: EMAIL, password: 'ada' })
assert.equal(weak.ok, false)
const person = accounts('save-person', { email: EMAIL, password: PASSWORD, name: 'Ada' })
assert.equal(person.ok, true)
console.log('declares an app and creates an account: ok')

const visit = browser()
const verifier = randomBytes(32).toString('base64url')
const authorize = `/oidc/auth?${new URLSearchParams({
  ...{ client_id: clientId, redirect_uri: `${NOTES}/auth/callback`, response_type: 'code' },
  ...{ scope: 'openid profile email', state: 'state', code_challenge_method: 'S256' },
  code_challenge: createHash('sha256').update(verifier).digest('base64url'),
})}`
const started = await visit(authorize)
assert.equal(started.status, 303)
assert.match(started.location, /sign-in/)

const experience = async (method, path, body) => {
  const { status, body: answer } = await visit(`/api/experience${path}`, { method, body })
  return { status, ...(answer && JSON.parse(answer)) }
}
// Nobody signs up without a mail server, whichever way they try.
await experience('PUT', '', { interactionEvent: 'Register' })
const code = await experience('POST', '/verification/verification-code', {
  interactionEvent: 'Register',
  identifier: { type: 'email', value: 'eve@coreloom.test' },
})
assert.ok(code.status >= 400, JSON.stringify(code))
await experience('POST', '/profile', { type: 'username', value: 'eve' })
await experience('POST', '/profile', { type: 'password', value: PASSWORD })
assert.equal((await experience('POST', '/identification', {})).status, 403)
assert.ok((await experience('POST', '/submit')).status >= 400)

await experience('PUT', '', { interactionEvent: 'SignIn' })
const { verificationId } = await experience('POST', '/verification/password', {
  identifier: { type: 'email', value: EMAIL },
  password: PASSWORD,
})
await experience('POST', '/identification', { verificationId })
let { redirectTo: next } = await experience('POST', '/submit')
while (!next.startsWith(NOTES)) next = new URL((await visit(next)).location, AUTH).href

const answer = await visit('/oidc/token', {
  method: 'POST',
  headers: {
    'content-type': 'application/x-www-form-urlencoded',
    authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
  },
  body: new URLSearchParams({
    ...{ grant_type: 'authorization_code', code: new URL(next).searchParams.get('code') },
    ...{ redirect_uri: `${NOTES}/auth/callback`, code_verifier: verifier },
  }).toString(),
})
const claims = JSON.parse(Buffer.from(JSON.parse(answer.body).id_token.split('.')[1], 'base64url'))
assert.equal(claims.iss, `${AUTH}/oidc`)
assert.equal(claims.sub, person.id)
assert.equal(claims.email, EMAIL)
console.log('signs in: ok')

const told = () => compose(['logs', '--no-color', 'notes']).split('logout_token=').length
const before = told()
// A browser sends this form by itself.
const { body: form } = await visit('/oidc/session/end')
const xsrf = /name="xsrf" value="([^"]+)"/.exec(form)?.[1]
assert.ok(xsrf, form)
await visit('/oidc/session/end/confirm', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ xsrf, logout: 'yes' }).toString(),
})
for (let left = 20; told() === before && left > 0; left -= 1) {
  await new Promise((resolve) => setTimeout(resolve, 250))
}
assert.equal(told(), before + 1, 'the app is told that the person signed out')
console.log('signs out of the app too: ok')

accounts('withdraw', { id: app.id })
assert.deepEqual(accounts('withdraw', { id: app.id }), {}, 'fine when it is already done')
assert.equal((await browser()(authorize)).status, 400)
console.log('withdraws an app: ok')
