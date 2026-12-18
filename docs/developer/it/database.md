# Database

Il server funziona con SQLite, Turso o PostgreSQL, tramite [Drizzle](https://orm.drizzle.team). `DATABASE_URL` sceglie quale:

| `DATABASE_URL` | Database |
| --- | --- |
| non impostata | file SQLite in `DB_FILE` (predefinito `data/veroplay.db`) |
| `file:percorso.db` | file SQLite |
| `libsql://….turso.io` | Turso, con il token in `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (es. Neon, Supabase) |

In locale i dati sono in `data/`: `dev.db` per lo sviluppo, `veroplay.db` per il link pubblico. Per un backup, ferma i container e copia la cartella.

## Cambiare le tabelle

Le tabelle sono descritte due volte, e i due file devono coincidere: `server/src/schema/sqlite.ts` (SQLite e Turso) e `server/src/schema/pg.ts` (PostgreSQL).

1. Modifica **entrambi** i file.
2. Genera le migrazioni:

   ```sh
   docker compose run --rm deps npm run db:generate -w server -- add_player_avatar
   ```

3. Controlla l'SQL e fai il commit di schema, migrazioni e file `meta/` insieme. I file delle migrazioni hanno come nome l'ora di creazione (UTC), es. `20261216131220_add_push_off.sql`.

Il server applica le nuove migrazioni all'avvio. Per aggiornare un database senza avviare il server, lancia `npm run db:migrate -w server`. Il typecheck fallisce se i due schemi sono diversi o manca una migrazione.

Non modificare mai una migrazione già su `main`. Per annullare qualcosa, cambia lo schema e generane una nuova.

Se su `main` è arrivata una nuova migrazione mentre la tua PR era aperta, un test fallisce (`server/src/migrations.test.ts`): le migrazioni devono restare in ordine, altrimenti in produzione il server ne salta una. Fai il merge di `main`, prendi la sua cartella `server/drizzle/`, cancella la tua migrazione e generala di nuovo.

## Copiare i dati

Per copiare giocatori, risultati, partite giocate sul dispositivo, missioni, account e i giochi già usciti e annunciati in un altro database vuoto:

```sh
docker compose run --rm deps npm run db:copy -w server -- file:/app/data/veroplay.db libsql://….turso.io
```

Con Turso, metti i token in `FROM_AUTH_TOKEN` e `TO_AUTH_TOKEN`.

## Controllare i dadi

Il server salva ogni tiro delle partite online di Farkle. Per confrontarli con le probabilità esatte, in totale e per giocatore:

```sh
docker compose run --rm -e DB_FILE=/app/data/veroplay.db deps npm run db:dice -w server
```

Con dadi equi, `z` sta quasi sempre tra -3 e 3. Servono alcune centinaia di tiri per una risposta utile.

## Quando il database è lento

Un database gratuito può metterci qualche secondo a svegliarsi. Intanto il server fa entrare i giocatori come ospiti e li ricollega al loro account appena il database risponde. Puoi cambiare le attese, in millisecondi, separate da virgole:

| Variabile | Predefinito |
| --- | --- |
| `DB_RETRY_DELAYS` (tentativi quando un giocatore si collega; `0` = subito ospite) | `300,1000,2000` |
| `DB_RECHECK_DELAYS` (controlli successivi; `0` = mai) | `5000,15000,30000,60000,120000` |
