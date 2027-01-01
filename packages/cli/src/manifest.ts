import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'

export const MANIFEST = '.coreloom/auth.json'

const address = z.url({
  protocol: /^https?$/,
  error: 'give an address, such as http://localhost:3335',
})
export const manifestSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,63}$/, 'use lowercase letters, digits and dashes'),
  name: z.string().min(1).max(128),
  apiUrl: address,
  webUrl: address,
  envFile: z.string().min(1),
})
export type Manifest = z.infer<typeof manifestSchema>

/** Undefined when the folder has none. */
export async function readManifest(root: string): Promise<Manifest | undefined> {
  const content = await readFile(path.join(root, MANIFEST), 'utf8').catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return undefined
      throw error
    },
  )
  if (content === undefined) return undefined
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

export async function writeManifest(root: string, manifest: Manifest): Promise<void> {
  const file = path.join(root, MANIFEST)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`)
}
