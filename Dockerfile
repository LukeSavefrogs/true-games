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
# How much longer the computer's pauses can be, in percent (empty: 20).
ARG VITE_CPU_PAUSE_LONGER_PERCENT
# Invite to the Discord server (empty: no Discord button).
ARG VITE_DISCORD_URL
# Invite new accounts to set up, and the tour of the site (empty: on).
ARG VITE_ONBOARDING_ENABLED
RUN npm run build -w client && npm run build -w server

# Only the packages the bundled server loads at run time (esbuild leaves
# them external): the client is already built, so its packages and every
# devDependency stay out of the image.
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev -w server && npm cache clean --force

FROM node:26-alpine
# tini as PID 1 passes SIGTERM on to node (a PID 1 ignores it by default).
RUN apk add --no-cache tini
WORKDIR /app
ENV NODE_ENV=production PORT=3001 DB_FILE=/data/veroplay.db
VOLUME /data
COPY --from=deps /app/node_modules node_modules
# package.json files: "type": "module" makes node load the bundle as ESM.
COPY package.json ./
COPY server/package.json server/
# Read by the server at run time, next to its bundle.
COPY server/drizzle server/drizzle
COPY server/emails server/emails
# The client's catalogs translate the push notifications.
COPY client/src/i18n/locales client/src/i18n/locales
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
EXPOSE 3001
# The server bundled to plain JavaScript, run by node itself: npm and tsx
# would add over 100 MB of memory, on a 512 MB instance, and npm wouldn't
# pass SIGTERM on (the server needs it to save its games before a deploy).
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server/dist/index.js"]
