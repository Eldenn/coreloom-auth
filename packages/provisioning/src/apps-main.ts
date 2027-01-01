import { randomBytes } from 'node:crypto'
import { createRemoteJWKSet } from 'jose'
import { grantAccess } from './access.ts'
import { nameServer, prepareCli } from './apps-access.ts'
import { createAppsServer } from './apps-server.ts'
import { readAppsServerSettings } from './environment.ts'
import { connect } from './management-api.ts'
import { APPS_SERVER_ID } from './services.ts'

async function main() {
  const env = readAppsServerSettings(process.env)
  // Made at each start and kept in memory: nobody has to store it.
  const secret = randomBytes(24).toString('hex')
  await grantAccess(env.DB_URL, secret, APPS_SERVER_ID)
  const connectNow = () =>
    connect({
      LOGTO_ENDPOINT: env.LOGTO_ENDPOINT,
      LOGTO_M2M_APP_ID: APPS_SERVER_ID,
      LOGTO_M2M_APP_SECRET: secret,
    })
  const api = await connectNow()
  await nameServer(api)
  const server = createAppsServer({
    issuer: `${env.LOGTO_PUBLIC_URL}/oidc`,
    clientId: await prepareCli(api),
    keys: createRemoteJWKSet(new URL(`${env.LOGTO_ENDPOINT}/oidc/jwks`)),
    hostFromLogto: env.HOST_FROM_LOGTO,
    connect: connectNow,
  })
  process.once('SIGTERM', () => server.close())
  server.listen(env.PORT, () => console.log(`Ready for the coreloom-auth command on ${env.PORT}.`))
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
