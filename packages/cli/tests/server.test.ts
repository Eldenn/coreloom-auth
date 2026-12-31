import { expect, it } from 'vitest'
import { safeUrl } from '../src/server.ts'

it.each([
  'https://auth.test',
  'http://localhost:3004',
  'http://127.0.0.1:3004',
])('talks to %s', (url) => expect(safeUrl(url).origin).toBe(url))

it.each([
  'http://auth.test',
  'http://localhost.evil.test',
  'file:///etc/passwd',
  'nope',
])('refuses to send a token to %s', (url) => expect(() => safeUrl(url)).toThrow(/https/))
