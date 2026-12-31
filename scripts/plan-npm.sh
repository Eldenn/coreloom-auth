#!/bin/sh
# Says whether a package, given by its folder in packages/, has a version that npm does not know yet.
# Read by .github/workflows/release.yml.
set -eu
cd "$(dirname "$0")/.."

folder=${1:?"usage: plan-npm.sh <folder>"}
name=@coreloom-auth/$folder
version=$(node -p "require('./packages/$folder/package.json').version")
status=$(curl -s -o /dev/null -w '%{http_code}' "https://registry.npmjs.org/$name")
if [ "$status" = 404 ]; then
  # npm trusts a workflow for a package that exists only.
  echo "::warning::$name is not on npm: publish its first version by hand, see .changeset/README.md." >&2
elif [ "$status" != 200 ]; then
  echo "npm answered $status." >&2
  exit 1
elif [ "$(npm view "$name" version)" = 0.0.0-stage ]; then
  # What npm shows until someone approves the first version.
  echo "::warning::The first version of $name waits for an approval on npmjs.com, in Staged Packages." >&2
elif npm view "$name@$version" version 2>/dev/null | grep -q .; then
  echo "$name@$version is already on npm." >&2
else
  echo "Publishing $name@$version." >&2
  echo "publish=true"
fi
