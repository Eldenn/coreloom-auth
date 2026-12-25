import type { Session } from '@adonisjs/session'
import type { PendingSignIn } from './coreloom-auth.ts'

const PENDING_KEY = 'coreloom_auth_pending'
const SIGNED_IN_KEY = 'coreloom_auth'
// Sign-ins left open in other tabs. Old ones go, so that the session cannot grow without end.
const MAX_PENDING = 5

type SignedInState = { sid: string | null; idToken: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPending(value: unknown): value is PendingSignIn {
  return (
    isRecord(value) &&
    ['state', 'nonce', 'codeVerifier', 'returnTo'].every((key) => typeof value[key] === 'string')
  )
}

function readPending(session: Session): PendingSignIn[] {
  const stored: unknown = session.get(PENDING_KEY)
  return Array.isArray(stored) ? stored.filter(isPending) : []
}

export function rememberPending(session: Session, pending: PendingSignIn): void {
  session.put(PENDING_KEY, [...readPending(session), pending].slice(-MAX_PENDING))
}

/** Each pending sign-in is used once. */
export function takePending(session: Session, state: unknown): PendingSignIn | undefined {
  const all = readPending(session)
  const found = all.find((pending) => pending.state === state)
  if (found) {
    session.put(
      PENDING_KEY,
      all.filter((pending) => pending !== found),
    )
  }
  return found
}

export function rememberSignedIn(session: Session, state: SignedInState): void {
  session.forget(PENDING_KEY)
  session.put(SIGNED_IN_KEY, state)
}

export function readSignedIn(data: Record<string, unknown>): SignedInState | undefined {
  const state = data[SIGNED_IN_KEY]
  if (!isRecord(state) || typeof state.idToken !== 'string') return undefined
  return { idToken: state.idToken, sid: typeof state.sid === 'string' ? state.sid : null }
}
