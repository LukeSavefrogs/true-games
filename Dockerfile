# Production: a single container serving the PWA and the game server
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
# Client settings, read by Vite at build time (see README)
ARG VITE_TURN_REMINDER_MS
RUN npm run build -w client

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3001 DB_FILE=/data/veroplay.db
VOLUME /data
COPY --from=build /app /app
EXPOSE 3001
CMD ["npm", "run", "start", "-w", "server"]
