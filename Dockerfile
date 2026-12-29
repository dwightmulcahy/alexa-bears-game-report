# Dependencies are plain JavaScript, so one build serves every CPU type.
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
WORKDIR /app
COPY lambda/package.json lambda/package-lock.json lambda/
COPY server/package.json server/package-lock.json server/
RUN npm ci --omit=dev --prefix lambda && npm ci --omit=dev --prefix server

FROM node:24-alpine
LABEL org.opencontainers.image.source=https://github.com/dwightmulcahy/alexa-bears-game-report
# CI passes the release tag, commit and build time. They appear in the startup log.
ARG VERSION=local
ARG COMMIT=unknown
ARG BUILT=unknown
LABEL org.opencontainers.image.version=$VERSION org.opencontainers.image.revision=$COMMIT
ENV NODE_ENV=production PORT=3000 VERSION=$VERSION COMMIT=$COMMIT BUILT=$BUILT
WORKDIR /app
COPY --from=deps /app ./
COPY lambda/*.js lambda/
COPY server/index.js server/
USER node
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=5s CMD wget -qO- http://127.0.0.1:$PORT/health || exit 1
CMD ["node", "server/index.js"]
