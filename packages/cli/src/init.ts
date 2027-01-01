import type { Ask } from './ask.ts'
import { detect, findRoot } from './detect.ts'
import { resolveEnvFile } from './env-file.ts'
import { login } from './login.ts'
import { MANIFEST, type Manifest, manifestSchema, readManifest, writeManifest } from './manifest.ts'
import { declare } from './register.ts'
import { type Access, missingRole, openAccess, SignInNeeded } from './session.ts'

const QUESTIONS = {
  id: 'Identifier of the app, which never changes:',
  name: 'Name shown to people:',
  apiUrl: 'Address of the API:',
  webUrl: 'Address of the web app:',
  envFile: 'File of the API that receives the credentials:',
} satisfies Record<keyof Manifest, string>
const FIELDS = manifestSchema.keyof().options

async function askField(ask: Ask, field: keyof Manifest, suggestion?: string): Promise<string> {
  for (;;) {
    const answer = manifestSchema.shape[field].safeParse(await ask(QUESTIONS[field], suggestion))
    if (answer.success) return answer.data
    console.log(answer.error.issues.map(({ message }) => message).join('\n'))
  }
}

/** Describes the app from what its repository says, and asks only for the rest. */
export async function describeApp(root: string, ask: Ask | undefined): Promise<Manifest> {
  const found = await detect(root)
  const missing = FIELDS.filter((field) => found[field] === undefined)
  if (!ask) {
    if (missing.length === 0) return manifestSchema.parse(found)
    throw new Error(`Could not find ${missing.join(', ')}: run this in a terminal to be asked.`)
  }
  for (const field of missing) found[field] = await askField(ask, field)
  for (;;) {
    console.log(FIELDS.map((field) => `  ${field.padEnd(8)} ${found[field]}`).join('\n'))
    const answer = await ask('Declare this app? yes, or no to change it', 'yes')
    if (/^y(es)?$/i.test(answer)) return manifestSchema.parse(found)
    if (!/^no?$/i.test(answer)) continue
    for (const field of FIELDS) found[field] = await askField(ask, field, found[field])
  }
}

export type InitOptions = {
  /** Undefined to keep the server of the current sign-in. */
  url: string | undefined
  defaultUrl: string
  ask: Ask | undefined
  open: (page: string) => void
}

async function signIn({ url, defaultUrl, ask, open }: InitOptions): Promise<Access> {
  let server = url ?? defaultUrl
  let access: Access | undefined
  try {
    access = await openAccess(url)
    server = access.session.url
  } catch (error) {
    if (!(error instanceof SignInNeeded)) throw error
    server = url ?? error.url ?? defaultUrl
  }
  if (!access) {
    await login(server, open)
    access = await openAccess()
  }
  while (!access.mayManageApps) {
    const { who } = access.session
    if (!ask) throw new Error(missingRole(who))
    await ask(`${who} may not manage apps yet. This is needed once for each account.
In the coreloom-auth repository, run: pnpm logto:admin ${who}
Then press Enter here to go on.`)
    // The role only counts for a new sign-in.
    await login(server, open)
    access = await openAccess()
  }
  return access
}

/** Everything a repository needs, from nothing. Safe to run again. */
export async function init(from: string, options: InitOptions): Promise<string> {
  const root = await findRoot(from)
  const current = await readManifest(root)
  const manifest = current ?? (await describeApp(root, options.ask))
  // Before the sign-in: nothing must be declared when its secret has nowhere to go.
  await resolveEnvFile(root, manifest.envFile)
  const access = await signIn(options)
  const message = await declare(root, manifest, access)
  if (current) return message
  await writeManifest(root, manifest)
  return `${message}\n${MANIFEST} describes the app and holds no secret: commit it.`
}
