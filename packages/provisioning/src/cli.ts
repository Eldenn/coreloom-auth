import { parseArgs } from 'node:util'
import { grantAppsRole } from './apps-access.ts'
import { serviceCredentials } from './credentials.ts'
import { type Environment, readEnvironment } from './environment.ts'
import { connect, type ManagementApi } from './management-api.ts'
import { buildPlan, desiredOf } from './plan.ts'

const USAGE = `Usage:
  plan [--exit-code]     show what would change in Logto; with --exit-code, exit with 2 if anything would
  apply                  make those changes
  credentials <service>  print the settings a service needs, its secret included
  admin <email>          let someone manage apps with the coreloom-auth command`

const PENDING_CHANGES_EXIT_CODE = 2

async function runPlan(api: ManagementApi, env: Environment, apply: boolean): Promise<number> {
  const { changes, warnings } = await buildPlan(api, desiredOf(env), env.LOGTO_M2M_APP_ID)
  for (const warning of warnings) console.warn(`Warning: ${warning}`)
  if (changes.length === 0) console.log(`${env.LOGTO_ENDPOINT} is up to date.`)
  for (const change of changes) {
    if (apply) await change.apply()
    console.log(`${apply ? 'Done' : 'Would'}: ${change.summary}`)
  }
  return changes.length
}

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { 'exit-code': { type: 'boolean', default: false } },
  })
  const [command, argument, ...rest] = positionals
  const known =
    command === 'credentials' || command === 'admin'
      ? argument !== undefined && rest.length === 0
      : (command === 'plan' || command === 'apply') && argument === undefined
  if (!known) throw new Error(USAGE)

  const env = readEnvironment(process.env)
  const api = await connect(env)
  if (argument !== undefined) {
    if (command === 'admin') {
      await grantAppsRole(api, argument)
      console.log(`${argument} can manage apps.`)
    } else {
      console.log(await serviceCredentials(api, env, argument))
    }
    return
  }
  const pending = await runPlan(api, env, command === 'apply')
  if (command === 'plan' && values['exit-code'] && pending > 0) {
    process.exitCode = PENDING_CHANGES_EXIT_CODE
  }
}

try {
  await main()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
