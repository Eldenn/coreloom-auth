import { AppFactory } from '@adonisjs/core/factories/app'
import { EmitterFactory } from '@adonisjs/core/factories/events'
import { LoggerFactory } from '@adonisjs/core/factories/logger'
import { Database } from '@adonisjs/lucid/database'
import { Adapter, BaseModel, column } from '@adonisjs/lucid/orm'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { AccountConflict, findOrCreateAccount, type Identity } from '../src/index.ts'

const ada: Identity = {
  logtoId: 'ada',
  email: 'ada@coreloom.test',
  emailVerified: true,
  name: 'Ada',
}

// PostgreSQL itself, in this process: its unique column is what refuses a second account.
const PORT = 45432
const postgres = new PGLiteSocketServer({ db: new PGlite(), port: PORT, host: '127.0.0.1' })
let db: Database

class User extends BaseModel {
  declare id: number
  declare logtoId: string | null
  declare email: string | null
  declare fullName: string | null
}
column({ isPrimary: true })(User.prototype, 'id')
for (const name of ['logtoId', 'email', 'fullName']) column()(User.prototype, name)

beforeAll(async () => {
  await postgres.start()
  const app = new AppFactory().create(new URL('./', import.meta.url))
  db = new Database(
    {
      connection: 'main',
      connections: {
        main: {
          client: 'pg',
          connection: { host: '127.0.0.1', port: PORT, user: 'postgres', database: 'postgres' },
          // PGlite serves one connection at a time.
          pool: { min: 0, max: 1 },
        },
      },
    },
    new LoggerFactory().create(),
    new EmitterFactory().create(app),
  )
  BaseModel.$adapter = new Adapter(db)
  await db.connection().schema.createTable('users', (table) => {
    table.increments('id')
    table.string('logto_id').unique()
    table.string('email').unique()
    table.string('full_name')
  })
})
beforeEach(() => db.from('users').delete())
afterAll(async () => {
  await db.manager.closeAll()
  await postgres.stop()
})

describe('findOrCreateAccount', () => {
  it('creates an account once, and finds it again after its email changed', async () => {
    const created = await findOrCreateAccount(User, ada, {
      create: (user, identity) => {
        user.fullName = identity.name
      },
    })
    expect(created).toMatchObject({ logtoId: 'ada', email: ada.email, fullName: 'Ada' })
    const again = await findOrCreateAccount(User, { ...ada, email: 'new@coreloom.test' })
    expect(again.id).toBe(created.id)
  })

  it('creates one account for simultaneous first requests', async () => {
    const accounts = await Promise.all([1, 2, 3].map(() => findOrCreateAccount(User, ada)))
    expect(new Set(accounts.map(({ id }) => id)).size).toBe(1)
    expect(await User.all()).toHaveLength(1)
  })

  it('links an older account only when the email is proven on both sides', async () => {
    const older = await User.create({ email: ada.email })
    const yes = { mayLink: () => true }
    await expect(findOrCreateAccount(User, ada)).rejects.toThrow(AccountConflict)
    await expect(findOrCreateAccount(User, { ...ada, emailVerified: false }, yes)).rejects.toThrow(
      AccountConflict,
    )
    expect((await findOrCreateAccount(User, ada, yes)).id).toBe(older.id)
    expect((await User.findOrFail(older.id)).logtoId).toBe('ada')
  })

  it('never hands over an account tied to someone else', async () => {
    await User.create({ email: ada.email, logtoId: 'grace' })
    await expect(findOrCreateAccount(User, ada, { mayLink: () => true })).rejects.toThrow(
      AccountConflict,
    )
  })
})
