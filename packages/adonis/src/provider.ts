import type { ApplicationService } from '@adonisjs/core/types'
import { SessionCollection } from '@adonisjs/session'
import type { CoreloomAuthConfig } from './config.ts'
import { CoreloomAuth } from './coreloom-auth.ts'

export default class CoreloomAuthProvider {
  readonly app: ApplicationService

  constructor(app: ApplicationService) {
    this.app = app
  }

  register() {
    this.app.container.singleton(CoreloomAuth, () => {
      const config = this.app.config.get<CoreloomAuthConfig | undefined>('coreloom_auth')
      if (!config) throw new Error('config/coreloom_auth.ts is missing')
      return new CoreloomAuth(config)
    })
  }

  /** Fails at startup rather than at the first sign-out, which nobody would notice. */
  async start() {
    if (this.app.getEnvironment() !== 'web') return
    const sessions = await this.app.container.make(SessionCollection)
    if (!sessions.supportsTagging()) {
      throw new Error(
        'Coreloom Auth closes sessions from the server: set the session store to redis, database or memory in config/session.ts',
      )
    }
  }
}
