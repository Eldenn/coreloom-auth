import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { ACCESS_SQL } from './access-sql.ts'

export const PROVISIONING_APP_ID = 'coreloom-provisioning'

type Query = { text: string; values: string[] }

/** The statements of a psql script, with the variables of psql turned into parameters. */
export function queriesOf(source: string, variables: Record<string, string>): Query[] {
  const statements = source.split(/;\s*$/m)
  return statements
    .filter((statement) => statement.trim() !== '')
    .map((statement) => {
      const values: string[] = []
      const text = statement.replaceAll(/:'(\w+)'/g, (_match, name: string) => {
        const value = variables[name]
        if (value === undefined) throw new Error(`The script asks for ${name}, which has no value`)
        values.push(value)
        return `$${values.length}`
      })
      return { text, values }
    })
}

/** Lets `secret` in, for as long as it is the one of the installation. Safe to run again. */
export async function grantAccess(
  databaseUrl: string,
  secret: string,
  app = PROVISIONING_APP_ID,
): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()
  try {
    await client.query('begin')
    const internal = `#internal:${randomBytes(16).toString('hex')}`
    for (const query of queriesOf(ACCESS_SQL, { app, secret, internal })) {
      await client.query(query)
    }
    await client.query('commit')
  } finally {
    await client.end()
  }
}
