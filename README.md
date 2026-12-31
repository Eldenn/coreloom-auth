# Coreloom Auth

One account for every Coreloom service, built on self-hosted [Logto](https://logto.io).

**Status: in progress.** Logto runs locally, configured from this repository, behind the Coreloom
sign-in page, and AdonisJS services connect to it with a package. The account center comes next; `AGENTS.md` lists what is here and what is planned.

## Quick start

You need **Node.js 26.3+**, **pnpm 11.5.2** (`mise install`, or `corepack enable`) and **Docker**
with Docker Compose.

```bash
git clone https://github.com/Eldenn/coreloom-auth.git
cd coreloom-auth
pnpm install
pnpm logto:up      # returns once Logto answers
pnpm logto:check   # checks its address and signing keys
pnpm logto:access  # gives this repository access to it, in .env
pnpm logto:apply   # applies the settings and declares the services
```

| Service | Address |
| --- | --- |
| Sign-in page and Logto (OpenID Connect) | http://localhost:3001 |
| Logto admin console | http://localhost:3002 |
| Mailpit (every outgoing email) | http://localhost:8026 |
| What the `coreloom-auth` command talks to | http://localhost:3004 |

The first visit to the console asks you to create its administrator; it is for looking, since the
settings live in this repository. `pnpm logto:down` stops everything and keeps the data;
`docker compose down -v` also deletes it.

## Install it

[Coreloom Hub](https://github.com/Eldenn/coreloom-hub) will install it with the first app that needs
it: [`hub/`](hub/README.md) holds what it reads.

## Release

Each pull request says what it changes for people, with `pnpm changeset`. From there, a "version
packages" pull request keeps itself up to date: merging it publishes the images, the release that goes
into the Hub's catalog, and `@coreloom-auth/adonis` and `@coreloom-auth/cli` on npm. See [`.changeset`](.changeset/README.md).

## The sign-in page

`apps/login` replaces Logto's own pages: sign-in, account creation, forgotten password, in English
and French, dark and light. Its image serves them and sends `/api`, `/oidc`, `/.well-known` and
`/consent` to Logto, because both must share one address: the pages rely on Logto's cookie.

`pnpm dev` serves the pages on http://localhost:5175 with live reload. Start a sign-in from a
service, then change the port in the address from 3001 to 5175.

`pnpm test:e2e` runs them in Chromium against the running stack. Install it once with
`pnpm --filter @coreloom-auth/login exec playwright install chromium`, and stop Coreloom Crew first:
the tests take its place on ports 3334 and 5174.

Logto checks new passwords against leaked ones at `api.pwnedpasswords.com`. Without access to it,
nobody can create an account or change a password.

## Connect a service

[`packages/adonis`](packages/adonis/README.md) gives an AdonisJS service its sign-in and sign-out,
and closes its session when the person signs out of another one. It is not on npm yet.

Logto calls each service to close its sessions. From its container, `localhost` is not this machine:
`CREW_INTERNAL_API_URL` says how to reach the API, which must then listen on `0.0.0.0`. Logto also
refuses private addresses unless `docker-compose.yml` allows them: see `LOGTO_ALLOWED_ADDRESSES` in
`.env.example`. When a session stays open after a sign-out elsewhere, look there first, since Logto
says nothing about a call that failed.

## Declare an app from its own repository

[`packages/cli`](packages/cli/README.md) is the `coreloom-auth` command. Someone signs in with it, and
it declares the app its repository describes: nothing changes here. Give an account the right to use
it with `pnpm logto:admin <email>`.

Logto only opens its Management API to machines, never to people. So the command talks to a small
server, the service `apps`, which can declare apps and nothing else.

`pnpm logto:plan` reports these apps as not declared in this repository, and leaves them alone.

## Logto's settings

`packages/provisioning` holds them as code: how people sign in, the password rules, the emails in
English and French, and the list of services. Running it again changes nothing that is already right.

| Command | What it does |
| --- | --- |
| `pnpm logto:plan` | Shows what would change; `--exit-code` makes it fail if anything would |
| `pnpm logto:apply` | Makes those changes |
| `pnpm logto:credentials crew` | Prints the settings a service needs, **its secret included** |
| `pnpm logto:admin <email>` | Lets someone manage apps with the `coreloom-auth` command |
| `pnpm logto:test` | Tries the running stack: sign-in of a service, emails, the `coreloom-auth` command |

### Add a service

From its own repository, with the `coreloom-auth` command. Or here, for every development stack to
have it:

1. Declare it in `packages/provisioning/src/services.ts`, and its two addresses in
   `environment.ts` and `.env.example`.
2. Run `pnpm logto:plan`, then `pnpm logto:apply`.
3. Give it the lines `pnpm logto:credentials <service>` prints.

An application that Logto holds and nobody declares here is reported, never deleted.

### Another Logto than the local one

`pnpm logto:access` only serves the local stack. Elsewhere, create a machine-to-machine application
with the role "Logto Management API access" in the console, then set every variable of
`.env.example` in the environment.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm lint` | Biome, on the whole repository |
| `pnpm check-types` | TypeScript, in every package |
| `pnpm test` | Unit tests |
| `pnpm test:hub` | Starts the files of a release, and uses them as the Hub does |
| `pnpm test:e2e` | The pages in a browser, against the running stack |
| `pnpm build` | Builds every package that has a build |

## Upgrade Logto

1. Read the [release notes](https://github.com/logto-io/logto/releases) of every version in between.
2. Back up the database: the container migrates it when it starts, and nothing brings it back.
3. Change the version in `apps/logto/Dockerfile`.
4. Run `pnpm logto:up`, then `pnpm logto:check` and `pnpm logto:plan`.

## License

[MIT](LICENSE)
