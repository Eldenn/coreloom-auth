import 'reflect-metadata'
import { createServer } from 'node:http'
import { IgnitorFactory } from '@adonisjs/core/factories'
import { defineConfig as defineSession, stores } from '@adonisjs/session'
import { type CoreloomAuthConfig, defineConfig, registerAuthRoutes } from '../src/index.ts'

type Options = Omit<CoreloomAuthConfig, 'signIn'> & {
  signIn?: CoreloomAuthConfig['signIn']
  /** Where to listen: the address in `apiUrl` is the one browsers use. */
  host?: string
  sessionStore?: 'memory' | 'cookie'
}

/** What a session guard does when it signs someone in, without its table of users. */
const openSession: CoreloomAuthConfig['signIn'] = async ({ session }, identity) => {
  session.regenerate()
  session.put('person', identity)
}

/** A real AdonisJS service, as small as can be, connected to Coreloom Auth. */
export async function startService({
  host = '127.0.0.1',
  sessionStore = 'memory',
  ...config
}: Options): Promise<{ close: () => Promise<void> }> {
  const app = new IgnitorFactory()
    .withCoreProviders()
    .withCoreConfig()
    .merge({
      config: {
        session: defineSession({
          enabled: true,
          cookieName: `session_${new URL(config.apiUrl).port}`,
          clearWithBrowser: false,
          age: '2h',
          cookie: { path: '/', httpOnly: true, sameSite: 'lax' },
          store: sessionStore,
          stores: { cookie: stores.cookie() },
        }),
        coreloom_auth: defineConfig({ signIn: openSession, ...config }),
      },
      rcFileContents: {
        providers: [
          () => import('@adonisjs/session/session_provider'),
          () => import('../src/provider.ts'),
        ],
      },
    })
    .create(new URL('./', import.meta.url))
    .createApp('web')
  await app.init()
  await app.boot()

  const router = await app.container.make('router')
  router.use([() => import('@adonisjs/core/bodyparser_middleware')])
  registerAuthRoutes(router)
  router.get('/auth/me', ({ session, response }) => {
    const person: unknown = session.get('person')
    return person ?? response.unauthorized({ message: 'Signed out' })
  })
  await app.start(() => {})

  const handler = await app.container.make('server')
  handler.use([() => import('@adonisjs/session/session_middleware')])
  await handler.boot()
  const server = createServer(handler.handle.bind(handler))
  // The next test starts another service on this port: `fetch` must not keep a connection to this one.
  server.maxRequestsPerSocket = 1
  await new Promise<void>((resolve) =>
    server.listen(Number(new URL(config.apiUrl).port), host, resolve),
  )
  return {
    close: async () => {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      await app.terminate()
    },
  }
}
