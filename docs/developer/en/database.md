# Database

The server works with SQLite, Turso or PostgreSQL, through [Drizzle](https://orm.drizzle.team). `DATABASE_URL` picks one:

| `DATABASE_URL` | Database |
| --- | --- |
| not set | SQLite file in `DB_FILE` (default `data/veroplay.db`) |
| `file:path.db` | SQLite file |
| `libsql://….turso.io` | Turso, with the token in `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (e.g. Neon, Supabase) |

Locally the data is in `data/`: `dev.db` for development, `veroplay.db` for the public link. To back it up, stop the containers and copy the folder.

## Changing the tables

The tables are described twice, and the two files must match: `server/src/schema/sqlite.ts` (SQLite and Turso) and `server/src/schema/pg.ts` (PostgreSQL).

1. Edit **both** files.
2. Generate the migrations:

   ```sh
   docker compose run --rm deps npm run db:generate -w server -- add_player_avatar
   ```

3. Check the SQL and commit the schema, the migrations and the `meta/` files together. Migration files are named by their creation time (UTC), e.g. `20261216131220_add_push_off.sql`.

The server applies new migrations when it starts. To update a database without starting the server, run `npm run db:migrate -w server`. The typecheck fails if the two schemas differ or a migration is missing.

Never edit a migration that is already on `main`. To undo something, change the schema and generate a new one.

If `main` got a new migration while your PR was open, a test fails (`server/src/migrations.test.ts`): the migrations must stay in order, or the server skips one in production. Merge `main`, take its `server/drizzle/` folder, delete your own migration and generate it again.

## Copying the data

To copy players, results, games played on the device, missions, accounts and the games already released and announced into another, empty database:

```sh
docker compose run --rm deps npm run db:copy -w server -- file:/app/data/veroplay.db libsql://….turso.io
```

With Turso, put the tokens in `FROM_AUTH_TOKEN` and `TO_AUTH_TOKEN`.

## Checking the dice

The server saves every roll of online Farkle games. To compare them with the exact odds, for everyone and for each player:

```sh
docker compose run --rm -e DB_FILE=/app/data/veroplay.db deps npm run db:dice -w server
```

With fair dice, `z` is almost always between -3 and 3. You need a few hundred rolls for a useful answer.

## When the database is slow

A free database can take a few seconds to wake up. Meanwhile the server lets players in as guests and reconnects them to their account once the database answers. You can change the waits, in milliseconds, separated by commas:

| Variable | Default |
| --- | --- |
| `DB_RETRY_DELAYS` (tries when a player connects; `0` = guest at once) | `300,1000,2000` |
| `DB_RECHECK_DELAYS` (later checks; `0` = never) | `5000,15000,30000,60000,120000` |
