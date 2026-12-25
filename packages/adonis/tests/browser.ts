/** Follows a sign-in as a browser does: one redirect at a time, with the cookies of the service. */
export class Browser {
  readonly #cookies = new Map<string, string>()

  async open(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers)
    headers.set('cookie', [...this.#cookies].map(([name, value]) => `${name}=${value}`).join('; '))
    const response = await fetch(url, { ...init, headers, redirect: 'manual' })
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ''] = cookie.split(';')
      const separator = pair.indexOf('=')
      this.#cookies.set(pair.slice(0, separator), pair.slice(separator + 1))
    }
    return response
  }

  /** Opens an address of the service or of Logto, and returns where the last redirect leads. */
  async follow(url: string, stopAt: string): Promise<string> {
    let next = url
    for (let hops = 0; hops < 10 && !next.startsWith(stopAt); hops++) {
      const location = (await this.open(next)).headers.get('location')
      if (location === null) throw new Error(`${next} does not redirect`)
      next = new URL(location, next).href
    }
    return next
  }
}
