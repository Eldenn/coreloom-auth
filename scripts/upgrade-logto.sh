#!/bin/sh
# Applies the database migrations of the Logto version set in docker-compose.yml. The target is read
# from the image itself, so that the version is written in one place.
set -eu
cd "$(dirname "$0")/.."
docker compose run --rm --entrypoint sh logto -c '
  version="$(node -p "require(\"./packages/core/package.json\").version")"
  npm run alteration deploy "$version"
'
