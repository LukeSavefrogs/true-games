# Production: a single container serving the PWA and the game server
FROM node:26-alpine AS build
# git: the build reads from the history when each game was added.
RUN apk add --no-cache git
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
# Pause between turns in card games, in milliseconds (empty: default).
ARG VITE_TURN_GAP_MS
# Idle time before "Tocca a te", in milliseconds (empty: default).
ARG VITE_TURN_REMINDER_MS
RUN npm run build -w client && rm -rf .git

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3001 DB_FILE=/data/veroplay.db
VOLUME /data
COPY --from=build /app /app
EXPOSE 3001
# tsx itself, not npm: npm doesn't pass SIGTERM on, and the server needs it
# to save its games before a deploy replaces it.
WORKDIR /app/server
CMD ["/app/node_modules/.bin/tsx", "src/index.ts"]
