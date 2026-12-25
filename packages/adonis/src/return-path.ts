/**
 * Where to send the person on the pages of the service. Anything that would leave them falls back
 * to the home page: a link to our sign-in must not end on someone else's site.
 */
export function returnAddress(webUrl: string, path: unknown): string {
  const home = new URL(webUrl)
  if (typeof path !== 'string' || !path.startsWith('/') || !URL.canParse(path, home)) {
    return home.href
  }
  const address = new URL(path, home)
  return address.origin === home.origin ? address.href : home.href
}
