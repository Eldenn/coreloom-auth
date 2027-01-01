import { spawn } from 'node:child_process'
import { homedir } from 'node:os'

const OPENERS: Partial<Record<NodeJS.Platform, readonly [string, ...string[]]>> = {
  darwin: ['open'],
  win32: ['rundll32', 'url.dll,FileProtocolHandler'],
}

/** Tries to open the page. A failure is silent: the address is on the screen too. */
export function openBrowser(url: string): void {
  const [program, ...args] = OPENERS[process.platform] ?? ['xdg-open']
  // Not from the repository, where Windows would look for the program first.
  const child = spawn(program, [...args, url], {
    ...{ cwd: homedir(), stdio: 'ignore', detached: true },
  })
  child.on('error', () => {})
  child.unref()
}
