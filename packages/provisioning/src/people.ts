import { type PasswordRuleCode, validatePassword } from '@coreloom-auth/auth-policy'
import { z } from 'zod'
import type { ManagementApi } from './management-api.ts'

const peopleOutput = z.array(z.object({ id: z.string() }))

export type Person = { email: string; password: string; name?: string | undefined }
export type SavedPerson =
  | { ok: true; id: string; created: boolean }
  /** The rules the password misses. */
  | { ok: false; rules: PasswordRuleCode[] }

export async function findPerson(
  api: ManagementApi,
  email: string,
): Promise<{ id: string } | undefined> {
  const query = new URLSearchParams({
    'search.primaryEmail': email,
    'mode.primaryEmail': 'exact',
    isCaseSensitive: 'false',
  })
  return (await api.get(`/users?${query}`, peopleOutput))[0]
}

/** Creates the account of someone, or gives a new password to the one that has this email. */
export async function savePerson(
  api: ManagementApi,
  { email, password, name }: Person,
): Promise<SavedPerson> {
  // Logto checks the passwords people choose on its pages, not the ones given through its API.
  const rules = validatePassword(password, { email, ...(name && { name }) })
  if (rules.length > 0) return { ok: false, rules }

  const current = await findPerson(api, email)
  if (current) {
    await api.send('PATCH', `/users/${current.id}/password`, { password })
    return { ok: true, id: current.id, created: false }
  }
  await api.send('POST', '/users', { primaryEmail: email, password, ...(name && { name }) })
  const created = await findPerson(api, email)
  if (!created) throw new Error('Logto did not keep the account')
  return { ok: true, id: created.id, created: true }
}
