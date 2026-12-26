#!/bin/sh
# Says what to release: the version of Coreloom Auth, and the commit that set it. Nothing when that version
# is already out. Read by .github/workflows/release.yml.
set -eu
cd "$(dirname "$0")/.."
file=apps/login/package.json

version=$(node -p "require('./$file').version")
if answer=$(gh api "repos/{owner}/{repo}/releases/tags/v$version" 2>&1); then
  echo "v$version is already released." >&2
  exit 0
fi
# Only a clear "not found" means it is not out: publishing a version twice would change its images.
case $answer in
  *"HTTP 404"*) ;;
  *)
    echo "$answer" >&2
    exit 1
    ;;
esac
ref=$(git log -1 --format=%H -G'"version":' -- "$file")
echo "Releasing v$version from $ref." >&2
echo "version=$version"
echo "ref=$ref"
