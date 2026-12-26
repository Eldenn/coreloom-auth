# Built from the root of the repository: docker build -f apps/login/Dockerfile .
FROM --platform=$BUILDPLATFORM node:26.3.0-alpine AS build
RUN npm install -g pnpm@11.5.2
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter @coreloom-auth/login...
RUN pnpm --filter @coreloom-auth/login build

FROM nginx:1.30.3-alpine
# nginx has variables of its own: only these two are ours.
ENV NGINX_ENVSUBST_FILTER="^(LOGTO_UPSTREAM|NGINX_LOCAL_RESOLVERS)$" \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY apps/login/docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/login/dist /usr/share/nginx/html
EXPOSE 8080
