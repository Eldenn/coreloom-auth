# Coreloom Auth

One account for every Coreloom service, built on self-hosted [Logto](https://logto.io).

**Status: foundation.** Logto runs locally with its own pages. The Coreloom sign-in page, the account
center and the AdonisJS package come next; `AGENTS.md` lists what is here and what is planned.

## Quick start

You need **Node.js 26.3+**, **pnpm 11.5.2** (`mise install`, or `corepack enable`) and **Docker**
with Docker Compose.

```bash
git clone https://github.com/Eldenn/coreloom-auth.git
cd coreloom-auth
pnpm install
pnpm logto:up      # returns once Logto answers
pnpm logto:check   # checks its address and signing keys
```

| Service | Address |
| --- | --- |
| Logto (sign-in, OpenID Connect) | http://localhost:3001 |
| Logto admin console | http://localhost:3002 |
| Mailpit (every outgoing email) | http://localhost:8026 |

The first visit to the console asks you to create its administrator. Copy `.env.example` to `.env`
to change an address or a port. `pnpm logto:down` stops everything and keeps the data;
`docker compose down -v` also deletes it.

Logto does not use Mailpit yet: its email settings arrive with `packages/provisioning`.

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
