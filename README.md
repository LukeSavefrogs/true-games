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

Il server funziona con SQLite, Turso o PostgreSQL (tramite [Kysely](https://kysely.dev)); si sceglie con `DATABASE_URL`:

| `DATABASE_URL` | Database |
|---|---|
| non impostata | file SQLite `DB_FILE` (default `data/veroplay.db`) |
| `file:percorso.db` | file SQLite |
| `libsql://….turso.io` | Turso, con il token in `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (es. Neon, Supabase) |

### Migrazioni

Lo schema è definito dalle migrazioni in `server/src/migrations/` (una per modifica, applicate in ordine di nome). All'avvio il server applica da solo quelle mancanti, quindi basta un deploy per aggiornare il database. La tabella `kysely_migration` ricorda quali sono già state applicate.

```sh
# nuova migrazione: server/src/migrations/<data>_<nome>.ts con up() e down()
docker compose run --rm deps npm run db:migrate -w server -- new add_player_avatar

docker compose run --rm deps npm run db:migrate -w server             # applica le mancanti
docker compose run --rm deps npm run db:migrate -w server -- status   # applicate e mancanti
docker compose run --rm deps npm run db:migrate -w server -- down     # annulla l'ultima
```

Le migrazioni devono funzionare con SQLite/Turso e con PostgreSQL: `isPostgres(db)` (in `server/src/migrate.ts`) serve per i pochi casi diversi, come le colonne auto-incrementali. Una migrazione già pubblicata non si modifica: per cambiare ancora lo schema se ne aggiunge una nuova.

In locale le classifiche sono salvate in `data/` (esclusa da git): `dev.db` per lo sviluppo, `veroplay.db` per la condivisione pubblica. Per un backup basta copiare la cartella a container fermi.

Per copiare giocatori e risultati in un altro database (vuoto):

```sh
docker compose run --rm deps npm run db:copy -w server -- file:data/veroplay.db libsql://….turso.io
```

Con Turso il token di destinazione va in `TO_AUTH_TOKEN` (quello di origine in `FROM_AUTH_TOKEN`).

## Deploy su Render

`render.yaml` descrive un servizio web Docker sul piano gratuito. Su Render: **New → Blueprint**, scegli il repository, poi imposta `DATABASE_URL` (e `DATABASE_AUTH_TOKEN` per Turso). Ogni push su `main` fa un nuovo deploy.

Sul piano gratuito il servizio si addormenta dopo un periodo senza visite: il primo accesso successivo impiega circa un minuto.

Ogni pull request ha un'anteprima su Render con un database SQLite temporaneo (`/tmp/veroplay-preview.db`), che sparisce con l'istanza: i dati di prova non finiscono mai nel database di produzione. Il server lo garantisce anche da sé: con `IS_PULL_REQUEST=true` (impostata da Render sulle anteprime) ignora `DATABASE_URL`.
