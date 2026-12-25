# Coreloom Auth

One account for every Coreloom service, built on self-hosted [Logto](https://logto.io).

**Status: in progress.** Logto runs locally, configured from this repository, with its own pages. The
Coreloom sign-in page, the AdonisJS package and the account center come next; `AGENTS.md` lists what is here and what is planned.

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
| Logto (sign-in, OpenID Connect) | http://localhost:3001 |
| Logto admin console | http://localhost:3002 |
| Mailpit (every outgoing email) | http://localhost:8026 |

The first visit to the console asks you to create its administrator; it is for looking, since the
settings live in this repository. `pnpm logto:down` stops everything and keeps the data;
`docker compose down -v` also deletes it.

## Logto's settings

`packages/provisioning` holds them as code: how people sign in, the password rules, the emails in
English and French, and the list of services. Running it again changes nothing that is already right.

| Command | What it does |
| --- | --- |
| `pnpm logto:plan` | Shows what would change; `--exit-code` makes it fail if anything would |
| `pnpm logto:apply` | Makes those changes |
| `pnpm logto:credentials crew` | Prints the settings a service needs, **its secret included** |
| `pnpm logto:test` | Tries the running stack: sign-in of a service, emails |

### Add a service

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
| `pnpm build` | Builds every package that has a build |

## Upgrade Logto

Logto refuses to start on a database that misses a migration.

1. Read the [release notes](https://github.com/logto-io/logto/releases) of every version in between.
2. Back up the database.
3. Change the version in `docker-compose.yml`.
4. Run `pnpm logto:upgrade`, then `pnpm logto:up` and `pnpm logto:check`.

## License

[MIT](LICENSE)
