#!/bin/sh
# Fills an empty database, brings an older one up to this version, then starts Logto.
set -eu
cd /etc/logto
npm run cli db seed -- --swe
# Read from the image, so that the version is written in one place.
CI=true npm run alteration deploy "$(node -p 'require("./packages/core/package.json").version')"
cd packages/core
export NODE_ENV=production
exec node --import /coreloom/relay.mjs .
