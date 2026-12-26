// Gives this repository access to the Management API of the local Logto, and writes it to `.env`.
// Local stack only; safe to run again, also on a new database.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { ACCESS_SQL } from '../packages/provisioning/src/access-sql.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const envFile = `${root}.env`
const APP_ID = 'coreloom-provisioning'

if (!existsSync(envFile)) copyFileSync(`${root}.env.example`, envFile)
const content = readFileSync(envFile, 'utf8')
const current = parseEnv(content)

const { hostname } = new URL(current.LOGTO_ENDPOINT ?? 'http://localhost:3001')
if (!['localhost', '127.0.0.1'].includes(hostname)) {
  console.error(`.env points at ${hostname}: create its credentials in Logto's console instead.`)
  process.exit(1)
}

const secret =
  current.LOGTO_M2M_APP_ID === APP_ID && current.LOGTO_M2M_APP_SECRET
    ? current.LOGTO_M2M_APP_SECRET
    : randomBytes(24).toString('hex')

const variables = {
  app: APP_ID,
  secret,
  internal: `#internal:${randomBytes(16).toString('hex')}`,
}
try {
  execFileSync(
    'docker',
    [
      ...['compose', 'exec', '-T', 'postgres', 'psql', '--quiet', '--single-transaction'],
      ...['-U', 'logto', '-d', 'logto', '-v', 'ON_ERROR_STOP=1'],
      ...Object.entries(variables).flatMap(([name, value]) => ['-v', `${name}=${value}`]),
    ],
    { cwd: root, input: ACCESS_SQL, stdio: ['pipe', 'inherit', 'inherit'] },
  )
} catch {
  // The error of `execFileSync` quotes the whole command, secret included.
  console.error("Could not write to Logto's database: is the stack up (`pnpm logto:up`)?")
  process.exit(1)
}

function withVariable(text, name, value) {
  const line = `${name}=${value}`
  const pattern = new RegExp(`^${name}=.*$`, 'm')
  return pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`
}
const updated = withVariable(content, 'LOGTO_M2M_APP_ID', APP_ID)
writeFileSync(envFile, withVariable(updated, 'LOGTO_M2M_APP_SECRET', secret))
console.log('The access to the local Logto is in .env.')
