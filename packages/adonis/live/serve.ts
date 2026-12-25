// Coreloom Crew, reduced to its sign-in: the browser tests of `apps/login` come from it and go back
// to it. It stands where the real one runs, with its real credentials.
import { createServer } from 'node:http'
import { serviceCredentials } from '@coreloom-auth/provisioning/credentials'
import { readEnvironment } from '@coreloom-auth/provisioning/environment'
import { connect } from '@coreloom-auth/provisioning/management-api'
import { startService } from '../tests/service.ts'

const env = readEnvironment(process.env)
const lines = (await serviceCredentials(await connect(env), env, 'crew')).split('\n')
const credentials = new Map(lines.map((line) => [line.split('=', 1)[0], line.replace(/^\w+=/, '')]))
const read = (name: string) => {
  const value = credentials.get(name)
  if (!value) throw new Error(`No ${name} for Coreloom Crew`)
  return value
}

await startService({
  issuer: read('OIDC_ISSUER'),
  clientId: read('OIDC_CLIENT_ID'),
  clientSecret: read('OIDC_CLIENT_SECRET'),
  apiUrl: env.CREW_API_URL,
  webUrl: env.CREW_WEB_URL,
  // Logto calls from its container.
  host: '0.0.0.0',
})
// Last: Playwright waits for this address.
createServer((_request, response) => response.end('Coreloom Crew')).listen(
  Number(new URL(env.CREW_WEB_URL).port),
)
