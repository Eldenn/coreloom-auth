import { resolveEnvFile, writeVariables } from './env-file.ts'
import { MANIFEST, type Manifest, readManifest } from './manifest.ts'
import { declareApp } from './server.ts'
import { type Access, missingRole, openAccess } from './session.ts'

/** Declares an app, and gives it its credentials. */
export async function declare(root: string, manifest: Manifest, access: Access): Promise<string> {
  const { envFile, ...app } = manifest
  const { session, token, mayManageApps } = access
  // First: nothing must be declared when its secret has nowhere to go.
  const file = await resolveEnvFile(root, envFile)
  if (!mayManageApps) throw new Error(missingRole(session.who))
  const { changed, issuer, clientId, clientSecret } = await declareApp(session.url, token, app)
  await writeVariables(file, {
    OIDC_ISSUER: issuer,
    OIDC_CLIENT_ID: clientId,
    OIDC_CLIENT_SECRET: clientSecret,
  })
  const state = changed ? 'is declared' : 'was already declared'
  return `${app.name} ${state}. Its OIDC_* settings are in ${envFile}.`
}

/** Declares the app that this folder describes. Safe to run again. */
export async function register(root: string): Promise<string> {
  const manifest = await readManifest(root)
  if (!manifest) {
    throw new Error(`There is no ${MANIFEST} in this folder. To create it: coreloom-auth init`)
  }
  await resolveEnvFile(root, manifest.envFile)
  return declare(root, manifest, await openAccess())
}
