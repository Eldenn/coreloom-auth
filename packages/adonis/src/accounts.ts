import type { LucidModel, LucidRow } from '@adonisjs/lucid/types/model'
import type { Identity } from './config.ts'
import { AccountConflict } from './errors.ts'

type AccountRow = LucidRow & { logtoId: string | null; email: string | null }
type AccountModel<Account extends AccountRow> = LucidModel & { new (): Account }

type Options<Account> = {
  /** Fills a new account. `logtoId` and `email` are already set. */
  create?: (account: Account, identity: Identity) => void | Promise<void>
  /**
   * Whether an account from before Coreloom Auth, with the same email, can be handed to this
   * person. Refuse those whose email the service never checked: whoever created one may not own
   * the address, and would keep their password on it.
   */
  mayLink?: (account: Account) => boolean
}

/**
 * The local account of a person: the one already tied to them, else an older one with the same
 * verified email, else a new one. Needs a unique `logto_id` column.
 */
export async function findOrCreateAccount<Account extends AccountRow>(
  model: AccountModel<Account>,
  identity: Identity,
  { create, mayLink = () => false }: Options<Account> = {},
): Promise<Account> {
  const { logtoId, email } = identity
  const known = () => model.findBy('logtoId', logtoId)

  const existing = await known()
  if (existing) return existing

  const older = email === null ? null : await model.findBy('email', email)
  if (older) {
    if (older.logtoId === logtoId) return older
    if (older.logtoId !== null || !identity.emailVerified || !mayLink(older)) {
      throw new AccountConflict()
    }
    older.logtoId = logtoId
    await older.save()
    return older
  }

  // Lucid types a new row by its base class: this keeps the columns of the model.
  const AccountClass: { new (): Account } = model
  const account = new AccountClass()
  account.logtoId = logtoId
  account.email = email
  await create?.(account, identity)
  try {
    return await account.save()
  } catch (error) {
    // Two first requests at once: the unique column let one through, and both get that account.
    const winner = await known()
    if (winner) return winner
    throw error
  }
}
