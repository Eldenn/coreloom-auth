# Coreloom Auth, as an app of Coreloom Hub

`coreloom.yaml` says what the app is, and `compose.yaml` how to run it. A release fills in its version
and the fingerprints of its images, and the Hub copies both files into its catalog.

| Container | What it does |
| --- | --- |
| `web` | The sign-in pages, and Logto behind them: the only one with an address |
| `logto` | Logto. It fills or migrates its database when it starts |
| `accounts` | Configures Logto when it starts, then takes the commands below |
| `postgres` | The database of Logto |

## Commands

The Hub runs them in the container `accounts`. Each reads JSON on its input, and answers with JSON:

| Command | Input | Answer |
| --- | --- | --- |
| `coreloom-accounts declare` | `id`, `name`, `url`, `callback`, `backchannelLogout` | `clientId`, `clientSecret`. The same ones when run again |
| `coreloom-accounts withdraw` | `id` | `{}`. Its people can no longer sign in to it |
| `coreloom-accounts save-person` | `email`, `password`, `name` (optional) | `{ ok: true, id, created }`, or `{ ok: false, rules }` with what the password misses |

`save-person` creates an account, or gives a new password to the one that has this email. When a
command fails, it ends with an error code and says why on its error output.

## Without a mail server

People prove their address with a code sent by email. When no mail server is given, sign-up and
password reset are closed, and accounts are created with `save-person`.

## Signing out everywhere

Logto calls each app when someone signs out, but refuses private addresses unless they are listed
exactly, and the one of the Hub's proxy changes. It calls `apps/logto/relay.mjs` instead, on
`127.0.0.1` in its own container, which only passes the call to an app next to it:
`notes.coreloom.localhost` beside `auth.coreloom.localhost`.

## Try it

`pnpm test:hub` builds the images, starts them with these files, and goes through all of it.
