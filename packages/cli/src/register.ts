import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { resolveEnvFile, writeVariables } from './env-file.ts'
import { declareApp } from './server.ts'
import { missingRole, openAccess } from './session.ts'

export const MANIFEST = '.coreloom/auth.json'

const address = z.url({ protocol: /^https?$/ })
const manifestSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,63}$/, 'use lowercase letters, digits and dashes'),
  name: z.string().min(1).max(128),
  apiUrl: address,
  webUrl: address,
  envFile: z.string().min(1),
})

async function readManifest(root: string) {
  const content = await readFile(path.join(root, MANIFEST), 'utf8').catch(() => undefined)
  if (content === undefined) {
    throw new Error(`There is no ${MANIFEST} in this folder: see the README of @coreloom-auth/cli.`)
  }
  let data: unknown
  try {
    data = JSON.parse(content)
  } catch (cause) {
    throw new Error(`${MANIFEST} is not valid JSON.`, { cause })
  }
  const manifest = manifestSchema.safeParse(data)
  if (!manifest.success) throw new Error(`${MANIFEST}:\n${z.prettifyError(manifest.error)}`)
  return manifest.data
}

/** Declares the app of this folder, and gives it its credentials. Safe to run again. */
export async function register(root: string): Promise<string> {
  const { envFile, ...app } = await readManifest(root)
  // First: nothing must be declared when its secret has nowhere to go.
  const file = await resolveEnvFile(root, envFile)
  const { session, token, mayManageApps } = await openAccess()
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
