// Lets Logto tell an installed app that someone signed out. Logto only calls exact private addresses,
// and the one of the proxy in front of the apps changes when it restarts: it calls this instead, on
// its own loopback, and nothing else is allowed. http://127.0.0.1:3003/notes/some/path becomes
// http://notes.coreloom.localhost/some/path, next to Logto's own address.
//
// Loaded by the process of Logto itself: one cannot run without the other.
import { createServer } from 'node:http'

const PORT = 3003
const TIMEOUT_MS = 10_000
const MAX_BODY_BYTES = 64 * 1024

/** The address of an app, or nothing when the path does not name one. */
export function targetOf(path, endpoint) {
  const match = /^\/([a-z0-9-]+)(\/[\w./-]*)$/.exec(path)
  const url = new URL(endpoint)
  const [, ...domain] = url.hostname.split('.')
  if (!match || domain.length === 0 || match[2].includes('//')) return undefined
  url.hostname = [match[1], ...domain].join('.')
  url.pathname = match[2]
  return url.href
}

export function createRelay(endpoint) {
  return createServer(async (request, response) => {
    const answer = (status) => response.writeHead(status).end()
    const target = request.method === 'POST' ? targetOf(request.url, endpoint) : undefined
    if (target === undefined) return answer(404)
    try {
      const chunks = []
      let size = 0
      for await (const chunk of request) {
        size += chunk.length
        if (size > MAX_BODY_BYTES) return answer(413)
        chunks.push(chunk)
      }
      const { status } = await fetch(target, {
        method: 'POST',
        headers: { 'content-type': request.headers['content-type'] ?? 'text/plain' },
        body: Buffer.concat(chunks),
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      // Logto itself says nothing when an app could not be told.
      if (status >= 300) console.error(`Sign-out: ${target} answered ${status}`)
      answer(status >= 300 ? 502 : status)
    } catch (error) {
      console.error(`Sign-out: ${target} could not be reached`, error.cause ?? error)
      answer(502)
    }
  })
}

if (process.env.CORELOOM_RELAY === 'on') {
  // The workers of Logto load this file too, with the environment as it is then: one relay is enough.
  delete process.env.CORELOOM_RELAY
  createRelay(process.env.ENDPOINT).listen(PORT, '127.0.0.1')
}
