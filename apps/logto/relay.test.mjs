import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'
import test from 'node:test'
import { createRelay, targetOf } from './relay.mjs'

const ENDPOINT = 'http://auth.coreloom.localhost:8480'

test('only leads next to Logto', () => {
  assert.equal(
    targetOf('/notes/auth/backchannel-logout', ENDPOINT),
    'http://notes.coreloom.localhost:8480/auth/backchannel-logout',
  )
  for (const path of [
    ...['/', '/notes', '/a.b/x', '/evil.test/x', '/@evil.test/x', '/notes//evil.test'],
    ...['http://evil.test/x', '/notes/x?y', '/notes/%2e%2e', '/NOTES/x'],
  ]) {
    assert.equal(targetOf(path, ENDPOINT), undefined, path)
  }
  assert.equal(targetOf('/notes/x', 'http://localhost:3001'), undefined)
})

test('passes the call on, and says when the app did not take it', async (context) => {
  const calls = []
  let status = 200
  const app = createServer(async (request, response) => {
    const { method, url, headers } = request
    calls.push([method, url, headers.host, headers['content-type'], await text(request)])
    response.writeHead(status, { location: 'http://evil.test' }).end()
  }).listen(0, '127.0.0.1')
  await once(app, 'listening')
  // 127.0.0.1 → 127.0.0.1: "127" stands for the name of the app.
  const relay = createRelay(`http://127.0.0.1:${app.address().port}`).listen(0, '127.0.0.1')
  await once(relay, 'listening')
  context.after(() => {
    app.close()
    relay.close()
  })
  const errors = context.mock.method(console, 'error', () => {})
  const ask = (method = 'POST') =>
    fetch(`http://127.0.0.1:${relay.address().port}/127/auth/backchannel-logout`, {
      method,
      ...(method === 'POST' && { body: new URLSearchParams({ logout_token: 'token' }) }),
    }).then((response) => response.status)

  assert.equal(await ask(), 200)
  assert.deepEqual(calls[0], [
    ...['POST', '/auth/backchannel-logout', `127.0.0.1:${app.address().port}`],
    ...['application/x-www-form-urlencoded;charset=UTF-8', 'logout_token=token'],
  ])
  assert.equal(await ask('GET'), 404)
  assert.equal(calls.length, 1)
  status = 302
  assert.equal(await ask(), 502)
  assert.equal(errors.mock.callCount(), 1)
  app.close()
  app.closeAllConnections()
  assert.equal(await ask(), 502)
  assert.equal(errors.mock.callCount(), 2)
})
