# The container "accounts" of an installation: hub/README.md says what it does.
# With another entry point, it is the service "apps" of docker-compose.yml.
# Built from the root of the repository: docker build -f packages/provisioning/Dockerfile .
FROM --platform=$BUILDPLATFORM node:26.3.0-alpine AS build
RUN npm install -g pnpm@11.5.2
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter @coreloom-auth/provisioning...
RUN pnpm --filter @coreloom-auth/provisioning build

FROM node:26.3.0-alpine
COPY --from=build /app/packages/provisioning/build/hub.cjs /app/packages/provisioning/build/apps.cjs /app/
COPY packages/provisioning/docker/coreloom-accounts packages/provisioning/docker/start.sh /usr/local/bin/
USER node
ENTRYPOINT ["sh", "/usr/local/bin/start.sh"]
