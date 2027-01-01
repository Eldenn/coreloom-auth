import { execFile } from 'node:child_process'
import { readFile, realpath, writeFile } from 'node:fs/promises'
import path from 'node:path'

/** Replaces the values that are there, adds the others at the end, and keeps every other line. */
export function withVariables(content: string, variables: Record<string, string>): string {
  let text = content
  for (const [name, value] of Object.entries(variables)) {
    // Quoted: a # or a space would cut the value.
    const line = `${name}=${/^[\w./:@-]*$/.test(value) ? value : JSON.stringify(value)}`
    const pattern = new RegExp(`^[ \\t]*(?:export[ \\t]+)?${name}[ \\t]*=.*$`, 'gm')
    if (text.search(pattern) >= 0) text = text.replace(pattern, () => line)
    else text = `${text}${text === '' || text.endsWith('\n') ? '' : '\n'}${line}\n`
  }
  return text
}

function gitIgnores(file: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    // In English, to recognize the message below.
    const options = { cwd: path.dirname(file), env: { ...process.env, LC_ALL: 'C' } }
    execFile('git', ['check-ignore', '-q', '--', file], options, (error, _output, problem) => {
      if (!error) resolve(true)
      else if (error.code === 1) resolve(false)
      // Nothing can be committed. Git gives the same code when it fails inside a repository.
      else if (error.code === 128 && problem.includes('not a git repository')) resolve(true)
      else {
        const reason = problem.trim() || 'is it installed?'
        const message = `git could not say whether the .env file is ignored: ${reason}`
        reject(new Error(message, { cause: error }))
      }
    })
  })
}

/** Where to write the secret of the app: inside the repository, and never where git keeps it. */
export async function resolveEnvFile(root: string, name: string): Promise<string> {
  const base = await realpath(root)
  const folder = await realpath(path.dirname(path.resolve(base, name))).catch(() => undefined)
  if (!folder) throw new Error(`The folder of ${name} does not exist.`)
  const beside = path.join(folder, path.basename(name))
  // The file itself may be a link that leads elsewhere.
  const file = await realpath(beside).catch(() => beside)
  const inside = path.relative(base, file)
  if (inside.startsWith('..') || path.isAbsolute(inside)) {
    throw new Error(`${name} is outside this folder.`)
  }
  if (!(await gitIgnores(file))) {
    throw new Error(`${name} is not ignored by git: a secret would end up in a commit.`)
  }
  return file
}

export async function writeVariables(
  file: string,
  variables: Record<string, string>,
): Promise<void> {
  const content = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return ''
    throw error
  })
  await writeFile(file, withVariables(content, variables), { mode: 0o600 })
}
