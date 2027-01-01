import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { connect } from 'node:net'
import { expect, it } from 'vitest'

const COMMAND = `
  const { listenForReturn } = await import(${JSON.stringify(new URL('../src/login.ts', import.meta.url).href)})
  const { redirectUri, returned, close } = await listenForReturn('state')
  console.log(redirectUri)
  const { finish } = await returned
  finish('done')
  close()
`

it('ends once the browser is back, even if it keeps another connection open', async () => {
  const command = execFile(process.execPath, ['--input-type=module', '-e', COMMAND])
  const ended = once(command, 'exit')
  if (!command.stdout) throw new Error('The command has no output')
  const [line] = await once(command.stdout, 'data')
  const address = new URL(String(line).trim())
  const idle = connect(Number(address.port), address.hostname)
  idle.on('error', () => {})
  await once(idle, 'connect')
  try {
    expect((await fetch(`${address}?state=another`)).status).toBe(404)
    expect(await (await fetch(`${address}?state=state`)).text()).toBe('done')
    expect(await ended).toEqual([0, null])
  } finally {
    idle.destroy()
    command.kill()
  }
}, 10_000)
