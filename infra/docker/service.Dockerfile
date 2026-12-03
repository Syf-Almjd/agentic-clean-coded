# One Dockerfile for every Node service: docker build -f infra/docker/service.Dockerfile --build-arg SERVICE=identity .
FROM node:22-alpine AS build
ARG SERVICE
ENV CI=true
RUN npm i -g pnpm@11
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm turbo run build --filter "@app/${SERVICE}..." \
 && pnpm --filter "@app/${SERVICE}" deploy --prod --legacy /out

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out .
USER node
HEALTHCHECK CMD wget -qO- http://127.0.0.1:${PORT:-8080}/health || exit 1
CMD ["node", "dist/main.js"]
