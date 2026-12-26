#!/bin/sh
# Starts Coreloom Auth from the files of a release, the way Coreloom Hub does, and goes through what
# the Hub and an installed app ask of it. SKIP_BUILD=1 uses the images that are there.
set -eu
cd "$(dirname "$0")/.."

work=$(mktemp -d)
export COMPOSE_PROJECT_NAME=coreloom-auth-test
export APP_URL=http://auth.coreloom.localhost:8490
export DB_PASSWORD=only-for-tests ACCOUNTS_SECRET=only-for-tests-only-for-tests-only
export SMTP_HOST='' SMTP_PORT='' SMTP_USER='' SMTP_PASSWORD='' SMTP_FROM=''
export COMPOSE_FILE="$work/compose.yaml:scripts/test-hub.compose.yaml"

finish() {
  status=$?
  [ "$status" -eq 0 ] || docker compose logs --no-color || true
  docker compose down --volumes || true
  rm -rf "$work"
}
trap finish EXIT

if [ -z "${SKIP_BUILD:-}" ]; then
  docker build --quiet --file apps/login/Dockerfile --tag coreloom-auth-login:test .
  docker build --quiet --tag coreloom-auth-logto:test apps/logto
  docker build --quiet --file packages/provisioning/Dockerfile --tag coreloom-auth-accounts:test .
fi
sh scripts/render-release.sh 0.0.0-test coreloom-auth-login:test coreloom-auth-logto:test \
  coreloom-auth-accounts:test postgres:17.12-alpine3.25 "$work"

docker compose up --detach --wait --wait-timeout 300
node scripts/test-hub.mjs
echo "== Again, on the same data"
docker compose up --detach --wait --wait-timeout 300 --force-recreate
node scripts/test-hub.mjs
