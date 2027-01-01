#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { login } from './login.ts'
import { openBrowser } from './open-browser.ts'
import { register } from './register.ts'
import { logout, whoami } from './session.ts'

const DEFAULT_URL = 'http://localhost:3004'
const USAGE = `Usage: coreloom-auth <command>
  login [--url <address>]  sign in with your browser (${DEFAULT_URL} unless told otherwise)
  whoami                   show who is signed in, and whether they may manage apps
  apps register            declare the app of .coreloom/auth.json, and fill in its .env file
  logout                   sign out on this machine`

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { url: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  })
  if (values.help) return console.log(USAGE)
  const command = positionals.join(' ')
  if (values.url !== undefined && command !== 'login') throw new Error(USAGE)
  switch (command) {
    case 'login':
      return console.log(await login(values.url ?? DEFAULT_URL, openBrowser))
    case 'whoami':
      return console.log(await whoami())
    case 'apps register':
      return console.log(await register(process.cwd()))
    case 'logout':
      return console.log(await logout())
    default:
      throw new Error(USAGE)
  }
}

try {
  await main()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
