import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import { parseEnv } from 'node:util'
import { z } from 'zod'
import { MANIFEST, type Manifest, manifestSchema } from './manifest.ts'

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  )
const read = (file: string) => readFile(file, 'utf8').catch(() => '')

/** The folder of the repository, from any folder inside it. */
export async function findRoot(from: string): Promise<string> {
  for (let folder = from; ; folder = path.dirname(folder)) {
    for (const mark of [MANIFEST, '.git']) {
      if (await exists(path.join(folder, mark))) return folder
    }
    if (folder === path.dirname(folder)) return from
  }
}

async function findApi(root: string): Promise<string | undefined> {
  for (const folder of ['apps/api', 'api', '.']) {
    for (const file of ['.env', '.env.example']) {
      if (await exists(path.join(root, folder, file))) return folder
    }
  }
  return undefined
}

async function readName(root: string): Promise<string> {
  const content = await read(path.join(root, 'package.json'))
  try {
    const { name } = z.object({ name: z.string() }).parse(JSON.parse(content))
    return name.replace(/^@[^/]*\//, '').replace(/-(workspace|monorepo)$/, '')
  } catch {
    return path.basename(root)
  }
}

async function readWebPort(root: string): Promise<string | undefined> {
  for (const folder of ['apps/web', 'web', '.']) {
    for (const file of ['vite.config.ts', 'vite.config.js']) {
      const content = await read(path.join(root, folder, file))
      const [, port] = /^\s*port:\s*(\d+)/m.exec(content) ?? []
      if (port) return port
    }
  }
  return undefined
}

export type Detected = { [Field in keyof Manifest]: Manifest[Field] | undefined }

/** What the repository already says about its app. Anything it does not say is undefined. */
export async function detect(root: string): Promise<Detected> {
  const api = await findApi(root)
  const variables: NodeJS.Dict<string> = {}
  if (api !== undefined) {
    for (const file of ['.env.example', '.env']) {
      // An empty value must not hide the one of the example.
      for (const [name, value] of Object.entries(
        parseEnv(await read(path.join(root, api, file))),
      )) {
        if (value) variables[name] = value
      }
    }
  }
  const local = (port: string | undefined) => port && `http://localhost:${port}`
  const id = (await readName(root)).toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const found = {
    id,
    name: id
      .split('-')
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' '),
    apiUrl: [variables.API_URL, local(variables.PORT)],
    webUrl: [variables.APP_URL, variables.WEB_URL, local(await readWebPort(root))],
    envFile: api === undefined ? undefined : path.posix.join(api, '.env'),
  }
  const valid = <Value>(schema: z.ZodType<Value>, values: unknown[]): Value | undefined => {
    for (const value of values) {
      const result = schema.safeParse(value)
      if (result.success) return result.data
    }
    return undefined
  }
  const { shape } = manifestSchema
  return {
    id: valid(shape.id, [found.id]),
    name: valid(shape.name, [found.name]),
    apiUrl: valid(shape.apiUrl, found.apiUrl),
    webUrl: valid(shape.webUrl, found.webUrl),
    envFile: valid(shape.envFile, [found.envFile]),
  }
}
