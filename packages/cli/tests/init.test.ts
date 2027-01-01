import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { detect, findRoot } from '../src/detect.ts'
import { describeApp, init } from '../src/init.ts'

let root = ''
const write = (file: string, content: string) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  writeFileSync(path.join(root, file), content)
}
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'coreloom-auth-'))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

const NOTES = {
  id: 'coreloom-notes',
  name: 'Coreloom Notes',
  apiUrl: 'http://localhost:3335',
  webUrl: 'http://localhost:5175',
  envFile: 'apps/api/.env',
}
const describeNotes = () => {
  write('package.json', '{"name":"coreloom-notes-workspace"}')
  write('apps/api/.env.example', 'PORT=3335\nAPI_URL=\nAPP_URL=http://localhost:5175\n')
}

it('finds the app in what the repository says', async () => {
  describeNotes()
  expect(await detect(root)).toEqual(NOTES)
  write('apps/api/.env', 'API_URL=https://api.test\nAPP_URL=\n')
  expect(await detect(root)).toEqual({ ...NOTES, apiUrl: 'https://api.test' })
})

it('finds the web address in the settings of Vite', async () => {
  write('apps/web/vite.config.ts', 'export default {\n  server: {\n    port: 5176,\n  },\n}\n')
  expect((await detect(root)).webUrl).toBe('http://localhost:5176')
})

it('works from any folder of the repository', async () => {
  write('.git/HEAD', '')
  write('apps/api/.env', '')
  expect(await findRoot(path.join(root, 'apps/api'))).toBe(root)
})

it('asks only for what is missing, and again when the answer is not valid', async () => {
  describeNotes()
  write('apps/api/.env.example', 'PORT=3335\n')
  const answers = ['nope', 'http://localhost:5175', 'yes']
  const ask = vi.fn(async () => answers.shift() ?? '')
  expect(await describeApp(root, ask)).toEqual(NOTES)
  expect(ask).toHaveBeenCalledTimes(3)
})

it('lets the person change what was found', async () => {
  describeNotes()
  const ask = async (question: string, suggestion = '') => {
    if (question.startsWith('Name')) return 'Notes'
    if (question.startsWith('Declare')) return ask.asked++ ? 'yes' : 'no'
    return suggestion
  }
  ask.asked = 0
  expect(await describeApp(root, ask)).toEqual({ ...NOTES, name: 'Notes' })
})

it('says what is missing when nobody can answer', async () => {
  await expect(describeApp(root, undefined)).rejects.toThrow(/apiUrl, webUrl, envFile/)
})

it('stops before the sign-in when git would keep the secret', async () => {
  describeNotes()
  execFileSync('git', ['init', '-q'], { cwd: root })
  const open = vi.fn()
  const options = { url: undefined, defaultUrl: 'http://localhost:1', ask: undefined, open }
  await expect(init(root, options)).rejects.toThrow(/not ignored by git/)
  expect(open).not.toHaveBeenCalled()
  expect(existsSync(path.join(root, '.coreloom'))).toBe(false)
})
