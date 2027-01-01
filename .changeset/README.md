# Changesets

Three things are released here, each with its own version:

| Package to choose | What it stands for |
| --- | --- |
| `@coreloom-auth/login` | Coreloom Auth itself, as the Hub installs it: the pages, Logto, its settings and `hub/` |
| `@coreloom-auth/adonis` | The package a service installs, on npm |
| `@coreloom-auth/cli` | The `coreloom-auth` command, on npm |

Every pull request adds a file here that says what changes for the people who use them:

```bash
pnpm changeset
```

Choose `patch` for a fix, `minor` for something new, `major` when people have something to do. When
nothing changes for them (documentation, CI, tests), add an empty one:

```bash
pnpm changeset add --empty
```

Then everything happens in `.github/workflows/release.yml`, on each push to `main`:

1. While changesets are pending, it opens or updates the "version packages" pull request, which raises
   the versions and writes the changelogs.
2. Merging that pull request is the release. For Coreloom Auth, the whole CI runs, then the images,
   the tag and the files of the Hub are published. For the other two, npm receives it.

A release that failed starts again with "Run workflow" on `main`, or with the next push.

## npm

The workflow holds no npm token: npm trusts it, by name. That is set on npmjs.com, in the settings of
the package, "Trusted publisher": GitHub Actions, `Eldenn`, `coreloom-auth`, `release.yml`, with
`npm publish` allowed. npm forgets it after 48 hours if nothing was published with it, so set it just
before merging a version.

npm only offers this for a package that exists. The very first version is published by hand, here for
`@coreloom-auth/adonis`:

```bash
pnpm install && pnpm --filter @coreloom-auth/adonis build
npm login && pnpm --filter @coreloom-auth/adonis publish --access public
```
