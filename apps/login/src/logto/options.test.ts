import { afterEach, expect, it, vi } from 'vitest'
import { readOptions } from './options'

afterEach(() => vi.unstubAllGlobals())

it.each([
  [Response.json({ signInMode: 'SignIn' }), false],
  [Response.json({ signInMode: 'SignInAndRegister' }), true],
  [new Response('', { status: 500 }), true],
])('knows whether emails can be sent', async (response, emails) => {
  vi.stubGlobal('fetch', async () => response)
  expect(await readOptions()).toEqual({ emails })
})
