# AGENTS.md

How to work on Coreloom Auth, for coding agents and people.

## What this is

One account for every Coreloom service: self-hosted Logto, a sign-in page and an account center on
top of it, a package that connects an AdonisJS service, and a command that declares an app from its
own repository. Logto already provides the APIs the two apps need. The only one of our own is the small
server that command talks to, in development.

## Map

| Path | What | State |
| --- | --- | --- |
| `docker-compose.yml` | Logto, its PostgreSQL and Mailpit, for development | here |
| `packages/auth-policy` | Password rules, shared by the pages and Logto's settings | here |
| `packages/config` | Shared TypeScript settings | here |
| `packages/provisioning` | Logto's settings and the list of services, as code; the commands of the Hub | here |
| `apps/login` | Sign-in page, on the same origin as Logto | here |
| `apps/logto` | Logto's image, with the relay that tells apps when someone signs out | here |
| `hub/` | What Coreloom Hub reads to install all this | here |
| `packages/adonis` | `@coreloom-auth/adonis`, what a service installs | here |
| `packages/cli` | `@coreloom-auth/cli`, the `coreloom-auth` command; its server is `apps-server.ts` in `packages/provisioning` | here |
| `apps/account` | Account center | next |

## Rules

- Write code, comments, messages and commits in English, whatever the conversation's language.
- Pin exact versions everywhere: no `latest`, `^` or `~`.
- TypeScript is `strict`: no `any`, no `@ts-ignore`, no `!`, and no `as` to silence the compiler.
- Use named exports, except where a framework requires a default one.
- Build interfaces with [Coreloom UI](https://github.com/Eldenn/coreloom-ui), and give every new
  string in English and French.
- Comment only to explain why.
- Change Logto's settings in `packages/provisioning`, never in its console: the next `apply` would
  undo it, and no other installation would have it.
- `apps/login/src/components/ui`, the `*-form.tsx` and `auth-layout.tsx` blocks, and
  `src/lib/{i18n,link,utils}` come from Coreloom UI: change them there first. `ui/form.tsx` and
  `lib/i18n.tsx` are cut down to what the pages use, so never overwrite them with `shadcn add`.

## Security

- Never commit a secret, a token or a `.env` file.
- A service never receives a token in the browser: it keeps its own session, in an `HttpOnly` cookie.
- Link an existing account by email only when Logto has verified that email.
- `/consent` belongs to Logto, which accepts for our own services on the server. Never accept from the page.
- Consent is automatic for declared Coreloom services only; refuse any other application.
- Allow Logto to call exact private addresses only, with `SSRF_ALLOWED_ADDRESSES`: never turn its
  protection off. Installed by the Hub, it only calls `127.0.0.1`: `apps/logto/relay.mjs` must never
  lead anywhere but to an app next to it.
- The server of `packages/cli` only declares apps and reads their credentials, for people who hold its
  role: never let it reach accounts, and never publish its port beyond this machine.
- Logto does not check the passwords given through its API: go through `savePerson`.
- Never turn on Logto's `DEV_FEATURES_ENABLED`.
- Never expose Logto's admin console publicly.

## Git

- Work on a branch, one subject per pull request, and never push to `main`.
- Write Conventional Commits: `type(scope): summary`.
- Never rewrite pushed history.
- Add a changeset to every pull request: see `.changeset/README.md`. Never raise a version by hand.

## Before a pull request

```bash
pnpm lint && pnpm check-types && pnpm test && pnpm build
```

When `hub/`, a `Dockerfile` or `packages/provisioning` changes, also run `pnpm test:hub`.

When `docker-compose.yml`, `apps/login`, `packages/adonis`, `packages/cli` or `packages/provisioning` changes, also run the stack:

```bash
pnpm logto:up && pnpm logto:check && pnpm logto:access && pnpm logto:apply && pnpm logto:test && pnpm test:e2e
```
