#!/bin/sh
# Prints what the changelog says of a version. Fails when it says nothing.
# Usage: release-notes.sh <version>
set -eu
cd "$(dirname "$0")/.."

notes=$(awk -v title="## $1" '$0 == title { on = 1; next } /^## / { on = 0 } on' apps/login/CHANGELOG.md)
[ -n "$notes" ] || {
  echo "apps/login/CHANGELOG.md says nothing of $1." >&2
  exit 1
}
echo "$notes"
