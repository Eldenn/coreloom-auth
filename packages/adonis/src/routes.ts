import type { HttpContext, Router } from '@adonisjs/core/http'
import { SessionCollection } from '@adonisjs/session'
import type {} from '@adonisjs/session/session_middleware'
import { CoreloomAuth, type Screen } from './coreloom-auth.ts'
import { AccountConflict, InvalidLogoutToken } from './errors.ts'
import { returnAddress } from './return-path.ts'
import { readSignedIn, rememberPending, rememberSignedIn, takePending } from './session-state.ts'

/** Why a sign-in failed, in the `auth_error` parameter of the page people land on. */
export type SignInError = 'cancelled' | 'expired' | 'email_in_use' | 'failed'

function readScreen(value: unknown): Screen | undefined {
  return value === 'register' || value === 'reset-password' ? value : undefined
}

async function login(ctx: HttpContext): Promise<void> {
  const auth = await ctx.containerResolver.make(CoreloomAuth)
  const returnTo = returnAddress(auth.config.webUrl, ctx.request.input('return_to'))
  const { url, pending } = await auth.startSignIn(returnTo, readScreen(ctx.request.input('screen')))
  rememberPending(ctx.session, pending)
  ctx.response.redirect(url)
}

async function callback(ctx: HttpContext): Promise<void> {
  const { request, response, session, logger } = ctx
  const auth = await ctx.containerResolver.make(CoreloomAuth)
  const fail = (reason: SignInError, returnTo = auth.config.webUrl) => {
    const address = new URL(returnTo)
    address.searchParams.set('auth_error', reason)
    response.redirect(address.href)
  }

  const pending = takePending(session, request.input('state'))
  if (!pending) return fail('expired')
  if (request.input('error') === 'access_denied') return fail('cancelled', pending.returnTo)
  try {
    const { identity, sid, idToken } = await auth.finishSignIn(request.parsedUrl.query, pending)
    await auth.config.signIn(ctx, identity)
    rememberSignedIn(session, { sid, idToken })
    // After `signIn`, which gives the session a new id: this is how Logto's request finds it.
    await session.tag(identity.logtoId)
    response.redirect(pending.returnTo)
  } catch (error) {
    if (error instanceof AccountConflict) return fail('email_in_use', pending.returnTo)
    logger.error({ err: error }, 'sign-in with Coreloom Auth failed')
    fail('failed', pending.returnTo)
  }
}

/** Answers with an address the page must open: only a real navigation reaches Logto's cookie. */
async function logout(ctx: HttpContext): Promise<{ redirectTo: string }> {
  const { session, logger } = ctx
  const auth = await ctx.containerResolver.make(CoreloomAuth)
  const signedIn = readSignedIn(session.all())
  session.clear()
  if (!signedIn) return { redirectTo: auth.config.webUrl }
  try {
    return { redirectTo: await auth.signOutUrl(signedIn.idToken) }
  } catch (error) {
    // The person asked to leave this service: that must work even while Logto is down.
    logger.error({ err: error }, 'could not build the sign-out address')
    return { redirectTo: auth.config.webUrl }
  }
}

/** Called by Logto itself, when the person signs out of any service. */
async function backchannelLogout(ctx: HttpContext): Promise<void> {
  const { request, response } = ctx
  response.header('cache-control', 'no-store')
  const token: unknown = request.input('logout_token')
  if (typeof token !== 'string') throw new InvalidLogoutToken()
  const auth = await ctx.containerResolver.make(CoreloomAuth)
  const { sub, sid } = await auth.readLogoutToken(token)

  const sessions = await ctx.containerResolver.make(SessionCollection)
  for (const { id, data } of await sessions.tagged(sub)) {
    // The same person can be signed in elsewhere, under another session at Logto.
    if (sid === null || readSignedIn(data)?.sid === sid) await sessions.destroy(id)
  }
  response.noContent()
}

/** Adds the routes of the sign-in. Returns their group, to add a middleware such as a limiter. */
export function registerAuthRoutes(router: Router) {
  return router
    .group(() => {
      router.get('/login', login).as('login')
      router.get('/callback', callback).as('callback')
      router.post('/logout', logout).as('logout')
      router.post('/backchannel-logout', backchannelLogout).as('backchannel_logout')
    })
    .prefix('/auth')
    .as('coreloom_auth')
}
