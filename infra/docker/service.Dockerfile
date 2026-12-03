# One Dockerfile for every Node service: docker build -f infra/docker/service.Dockerfile --build-arg SERVICE=identity .
FROM node:26-alpine AS build
ARG SERVICE
ENV CI=true
WORKDIR /repo
COPY . .
# pnpm version comes from package.json "packageManager", the single source of truth
RUN npm i -g "$(node -p "require('./package.json').packageManager.split('+')[0]")"
RUN pnpm install --frozen-lockfile \
 && pnpm turbo run build --filter "@app/${SERVICE}..." \
 && pnpm --filter "@app/${SERVICE}" deploy --prod /out

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
USER node
HEALTHCHECK CMD wget -qO- http://127.0.0.1:${PORT:-8080}/health || exit 1
CMD ["node", "dist/main.js"]
