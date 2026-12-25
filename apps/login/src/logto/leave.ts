/**
 * Follows the address Logto returned. The promise never settles, so the form stays busy until the
 * browser has left the page.
 */
export function leaveTo(url: string): Promise<never> {
  window.location.assign(url)
  return new Promise(() => {})
}
