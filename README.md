# veroPlay

PWA con giochi multigiocatore (a turni e in tempo reale) e giocatore singolo, con punti e classifiche.

## Avvio (serve solo Docker)

```sh
docker compose up
```

Apri http://localhost:5173. Il primo avvio installa le dipendenze (servizio `deps`).

## Struttura

- `shared/` – regole dei giochi (pure, usate da client e server), protocollo, punti
- `server/` – Node + Socket.IO: stanze, partite online autoritative, SQLite per le classifiche
- `client/` – React + Vite + PWA

## Aggiungere un gioco

1. Regole in `shared/src/games/<gioco>.ts` (interfaccia `TurnBasedGame`) e registrazione in `shared/src/registry.ts`
2. Interfaccia in `client/src/games/<gioco>/` e registrazione in `client/src/games/index.ts`

## Punti

Solo le partite online (verificate dal server): vittoria 3, pareggio 1, sconfitta 0.

## Giocare da un URL pubblico

```sh
docker compose up --build tunnel
```

Avvia la versione di produzione (anche su http://localhost:8080) e un tunnel Cloudflare:
l'indirizzo `https://….trycloudflare.com` compare nei log del tunnel e cambia a ogni avvio.
Chiunque abbia il link può entrare.

## Produzione

`docker build -t veroplay .` → un solo container sulla porta 3001 (PWA + server), database in `/data`.

## Dati

Le classifiche sono salvate in `data/` (esclusa da git): `dev.db` per lo sviluppo, `veroplay.db` per la condivisione pubblica. Per un backup basta copiare la cartella a container fermi.
