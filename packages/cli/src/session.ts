import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import * as oidc from 'openid-client'
import { z } from 'zod'
import { isLoopback, type ServerConfiguration, safeUrl } from './server.ts'

const sessionSchema = z.object({
  url: z.string(),
  issuer: z.url(),
  clientId: z.string(),
  resource: z.string(),
  scope: z.string(),
  refreshToken: z.string(),
  who: z.string(),
})
export type Session = z.infer<typeof sessionSchema>

function sessionFile(): string {
  const base = process.env.XDG_CONFIG_HOME || path.join(homedir(), '.config')
  return path.join(base, 'coreloom-auth', 'session.json')
}

export async function saveSession(session: Session): Promise<void> {
  const file = sessionFile()
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  // Renamed into place: a command stopped halfway must not lose the only valid token.
  const draft = `${file}.${process.pid}`
  await writeFile(draft, JSON.stringify(session), { mode: 0o600 })
  await rename(draft, file)
}

/** Signing in again is enough to go on. */
export class SignInNeeded extends Error {
  /** The server of the sign-in that ended, when there was one. */
  readonly url: string | undefined
  constructor(message: string, url?: string, options?: ErrorOptions) {
    super(message, options)
    this.url = url
  }
}

async function readSession(): Promise<Session> {
  const content = await readFile(sessionFile(), 'utf8').catch(() => undefined)
  if (content === undefined) throw new SignInNeeded('Sign in first: coreloom-auth login')
  try {
    return sessionSchema.parse(JSON.parse(content))
  } catch {
    throw new SignInNeeded('The saved sign-in cannot be read. Sign in again: coreloom-auth login')
  }
}

export function discover({ issuer, clientId }: Pick<ServerConfiguration, 'issuer' | 'clientId'>) {
  const url = safeUrl(issuer)
  const execute = isLoopback(url) ? [oidc.allowInsecureRequests] : []
  return oidc.discovery(url, clientId, undefined, oidc.None(), { execute })
}

export type Access = { session: Session; token: string; mayManageApps: boolean }

/** A token for the server of the apps, which lasts a few minutes and is never written anywhere. */
export async function openAccess(url?: string): Promise<Access> {
  const session = await readSession()
  if (url !== undefined && url !== session.url) {
    throw new SignInNeeded(`Sign in on ${url} first: coreloom-auth login --url ${url}`, url)
  }
  const { resource, scope } = session
  const configuration = await discover(session)
  let tokens: oidc.TokenEndpointResponse
  try {
    // No scope: Logto refuses to renew with one the person did not have when they signed in.
    tokens = await oidc.refreshTokenGrant(configuration, session.refreshToken, { resource })
  } catch (cause) {
    if (!(cause instanceof oidc.ResponseBodyError)) throw cause
    throw new SignInNeeded(
      'Your sign-in has expired. Sign in again: coreloom-auth login',
      session.url,
      { cause },
    )
  }
  // Logto gives a new one each time, and the old one stops working.
  if (tokens.refresh_token) await saveSession({ ...session, refreshToken: tokens.refresh_token })
  const mayManageApps = (tokens.scope ?? '').split(' ').includes(scope)
  return { session, token: tokens.access_token, mayManageApps }
}

export function missingRole(who: string): string {
  return `${who} may not manage apps. In the coreloom-auth repository: pnpm logto:admin <email>
Then sign in again: coreloom-auth login`
}

export async function whoami(): Promise<string> {
  const { session, mayManageApps } = await openAccess()
  if (!mayManageApps) return missingRole(session.who)
  return `${session.who} on ${session.url}, who may manage apps.`
}

export async function logout(): Promise<string> {
  const session = await readSession()
  // Forgotten here even when Logto does not answer.
  await rm(sessionFile(), { force: true })
  try {
    await oidc.tokenRevocation(await discover(session), session.refreshToken)
  } catch {
    return 'Signed out on this machine. Logto did not answer: the sign-in ends there by itself.'
  }
  return 'Signed out.'
}
