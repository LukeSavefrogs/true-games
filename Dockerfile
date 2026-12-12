# Produzione: un solo container che serve la PWA e il server di gioco
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci
COPY . .
RUN npm run build -w client

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3001 DB_FILE=/data/veroplay.db
VOLUME /data
COPY --from=build /app /app
EXPOSE 3001
CMD ["npm", "run", "start", "-w", "server"]
