# @coreloom-auth/adonis

Connects an AdonisJS 7 service to Coreloom Auth. The service keeps its own session in an `HttpOnly`
cookie, and no token ever reaches the browser.

| Route | What it does |
| --- | --- |
| `GET /auth/login` | Leaves for the sign-in page. `?return_to=/boards/7` comes back to a page of the service, `?screen=register` or `reset-password` opens another screen |
| `GET /auth/callback` | Opens the session |
| `POST /auth/logout` | Closes the session and answers `{ redirectTo }`, an address the page must open to sign out everywhere |
| `POST /auth/backchannel-logout` | Called by Logto when the person signs out of another service |

## Set up

**1. Sessions.** They must be kept on the server, in Redis, the database or memory: a session held in
a cookie cannot be closed from outside. The service refuses to start otherwise. Keep `sameSite` to
`lax`: with `strict`, the browser comes back from Logto without its session.

**2. Provider**, in `adonisrc.ts`, after the one of `@adonisjs/session`:

```ts
() => import('@coreloom-auth/adonis/provider'),
```

**3. Column**, in a migration of `users`:

```ts
table.string('logto_id').nullable().unique()
```

**4. Configuration**, in `config/coreloom_auth.ts`. `pnpm logto:credentials <service>` in the
coreloom-auth repository prints the first three values:

```ts
import { defineConfig, findOrCreateAccount } from '@coreloom-auth/adonis'
import User from '#app/users/models/user'
import env from '#start/env'

export default defineConfig({
  issuer: env.get('OIDC_ISSUER'),
  clientId: env.get('OIDC_CLIENT_ID'),
  clientSecret: env.get('OIDC_CLIENT_SECRET'),
  apiUrl: env.get('API_URL'),
  webUrl: env.get('FRONTEND_URL'),
  async signIn({ auth }, identity) {
    const user = await findOrCreateAccount(User, identity, {
      create: (account) => {
        account.fullName = identity.name
      },
    })
    await auth.use('web').login(user)
  },
})
```

**5. Routes**, in `start/routes.ts`. The group is returned, to add a rate limit for example:

```ts
registerAuthRoutes(router)
```

If CSRF protection is on, leave `/auth/backchannel-logout` out of it: Logto calls it, with a signed
token. Do not use "remember me" tokens: they would open again a session closed from elsewhere.

## Accounts that already exist

`findOrCreateAccount` refuses to hand over an older account with the same email unless Logto has
verified that email **and** `mayLink` accepts the account. Accept only those whose email the service
had checked, or whoever created one with someone else's address keeps a way in:

```ts
mayLink: (account) => account.emailVerifiedAt !== null,
```

## When a sign-in fails

People land on the page they came from, with `auth_error` in its address:

| Value | Meaning |
| --- | --- |
| `cancelled` | They gave up |
| `expired` | The sign-in is too old, or was started in another browser |
| `email_in_use` | Another account of the service has this email |
| `failed` | Anything else: the reason is in the logs of the service |

## Tests

`startFakeLogto()` starts an OpenID Connect provider in the test process, so a service tests its
sign-in without Docker:

```ts
import { startFakeLogto } from '@coreloom-auth/adonis/testing'

const logto = await startFakeLogto() // issuer, clientId, clientSecret
logto.person = { sub: 'ada', email: 'ada@example.com', email_verified: true }
```

`logto.person = null` cancels the sign-in, and `logto.logoutToken('ada')` is what Logto sends when
someone signs out elsewhere.
