// Checks that the Logto of docker-compose.yml answers as an OpenID Connect provider under the
// address the services will use. Run it once `pnpm logto:up` has returned.
const endpoint = process.env.LOGTO_ENDPOINT ?? 'http://localhost:3001'
const expectedIssuer = new URL('/oidc', endpoint).href

async function readJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response.json()
}

try {
  const configuration = await readJson(`${expectedIssuer}/.well-known/openid-configuration`)
  if (configuration.issuer !== expectedIssuer) {
    throw new Error(`issuer is ${configuration.issuer}, expected ${expectedIssuer}`)
  }
  const { keys } = await readJson(configuration.jwks_uri)
  if (!Array.isArray(keys) || keys.length === 0) {
    throw new Error(`${configuration.jwks_uri} has no signing key`)
  }
  console.log(`Logto is ready: issuer ${configuration.issuer}, ${keys.length} signing key(s).`)
} catch (error) {
  console.error(`Logto check failed: ${error instanceof Error ? error.message : error}`)
  process.exitCode = 1
}
