import { Exception } from '@adonisjs/core/exceptions'

/** Another local account already uses this email, and nothing proves that it is the same person. */
export class AccountConflict extends Exception {
  static override status = 409
  static override code = 'E_ACCOUNT_CONFLICT'
  static override message = 'Another account already uses this email'
}

export class InvalidLogoutToken extends Exception {
  static override status = 400
  static override code = 'E_INVALID_LOGOUT_TOKEN'
  static override message = 'Invalid logout token'
}
