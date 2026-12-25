/** `login_hint` is an OpenID Connect parameter: the email a service already knows. */
export function readLoginHint(search: Record<string, unknown>): string | undefined {
  return typeof search.login_hint === 'string' ? search.login_hint : undefined
}
