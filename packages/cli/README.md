# @coreloom-auth/cli

Declares the app of a repository in Coreloom Auth, and gives it the credentials to sign people in.

```bash
pnpm add -D @coreloom-auth/cli
pnpm coreloom-auth login
pnpm coreloom-auth apps register
```

| Command | What it does |
| --- | --- |
| `login` | Signs you in with your browser. `--url` gives another address than `http://localhost:3004` |
| `whoami` | Shows who is signed in, and whether they may manage apps |
| `apps register` | Declares the app of `.coreloom/auth.json`, or updates it, and fills in its `.env` file |
| `logout` | Signs out on this machine |

## Who may use it

Being signed in is not enough: an account needs the role "Coreloom apps administrator". In the
coreloom-auth repository, once the account exists:

```bash
pnpm logto:admin ada@example.com
```

Then sign in again. When the role is taken back, access ends within ten minutes.

## `.coreloom/auth.json`

In the repository of the app, next to the settings of the other Coreloom commands. It holds no secret:
commit it. Run the command from the folder that holds `.coreloom`: `envFile` starts from there too.

```json
{
  "id": "coreloom-notes",
  "name": "Coreloom Notes",
  "apiUrl": "http://localhost:3335",
  "webUrl": "http://localhost:5175",
  "envFile": "apps/api/.env"
}
```

| Field | What it is |
| --- | --- |
| `id` | Identifies the app. Never change it: the app would get new credentials. `crew` and `coreloom-cli` are reserved |
| `name` | Shown to people |
| `apiUrl` | Public address of the API, which holds the routes of [`@coreloom-auth/adonis`](../adonis/README.md) |
| `webUrl` | Where the browser returns after a sign-out |
| `envFile` | Where to write `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`. Its other lines are kept |

The command refuses an `envFile` that git does not ignore, or that is outside the repository. It
never prints the secret.

To close the session of an app when someone signs out elsewhere, Logto calls its API from a
container: the API must listen on `0.0.0.0`, not only on `localhost`.

## What it keeps

`~/.config/coreloom-auth/session.json`, which only you can read, holds what renews your sign-in. It
gives access to the apps, never to the accounts of people.

It talks to the service `apps` of the development stack. In an installation, Coreloom Hub declares
the apps itself.
