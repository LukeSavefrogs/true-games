# Base de datos

El servidor funciona con SQLite, Turso o PostgreSQL, mediante [Drizzle](https://orm.drizzle.team). `DATABASE_URL` elige cuál:

| `DATABASE_URL` | Base de datos |
| --- | --- |
| sin definir | archivo SQLite en `DB_FILE` (por defecto `data/veroplay.db`) |
| `file:ruta.db` | archivo SQLite |
| `libsql://….turso.io` | Turso, con el token en `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (p. ej. Neon, Supabase) |

En local los datos están en `data/`: `dev.db` para el desarrollo, `veroplay.db` para el enlace público. Para una copia de seguridad, para los contenedores y copia la carpeta.

## Cambiar las tablas

Las tablas se describen dos veces, y los dos archivos deben coincidir: `server/src/schema/sqlite.ts` (SQLite y Turso) y `server/src/schema/pg.ts` (PostgreSQL).

1. Modifica **los dos** archivos.
2. Genera las migraciones:

   ```sh
   docker compose run --rm deps npm run db:generate -w server -- add_player_avatar
   ```

3. Revisa el SQL y haz commit del esquema, las migraciones y los archivos `meta/` juntos. Los archivos de las migraciones se llaman por su hora de creación (UTC), p. ej. `20261216131220_add_push_off.sql`.

El servidor aplica las migraciones nuevas al arrancar. Para actualizar una base de datos sin arrancar el servidor, ejecuta `npm run db:migrate -w server`. El typecheck falla si los dos esquemas son distintos o falta una migración.

Nunca modifiques una migración que ya está en `main`. Para deshacer algo, cambia el esquema y genera una nueva.

Si en `main` ha llegado una migración nueva mientras tu PR estaba abierta, un test falla (`server/src/migrations.test.ts`): las migraciones deben seguir en orden, o en producción el servidor se salta una. Haz merge de `main`, toma su carpeta `server/drizzle/`, borra tu migración y genérala de nuevo.

## Copiar los datos

Para copiar jugadores, resultados, partidas jugadas en el dispositivo, misiones, cuentas y los juegos ya publicados y anunciados a otra base de datos vacía:

```sh
docker compose run --rm deps npm run db:copy -w server -- file:/app/data/veroplay.db libsql://….turso.io
```

Con Turso, pon los tokens en `FROM_AUTH_TOKEN` y `TO_AUTH_TOKEN`.

## Comprobar los dados

El servidor guarda cada tirada de las partidas online de Farkle. Para compararlas con las probabilidades exactas, en total y por jugador:

```sh
docker compose run --rm -e DB_FILE=/app/data/veroplay.db deps npm run db:dice -w server
```

Con dados justos, `z` está casi siempre entre -3 y 3. Hacen falta unos cientos de tiradas para una respuesta útil.

## Cuando la base de datos va lenta

Una base de datos gratuita puede tardar unos segundos en despertar. Mientras tanto el servidor deja entrar a los jugadores como invitados y los vuelve a conectar a su cuenta en cuanto la base de datos responde. Puedes cambiar las esperas, en milisegundos, separadas por comas:

| Variable | Por defecto |
| --- | --- |
| `DB_RETRY_DELAYS` (intentos cuando un jugador se conecta; `0` = invitado enseguida) | `300,1000,2000` |
| `DB_RECHECK_DELAYS` (comprobaciones posteriores; `0` = nunca) | `5000,15000,30000,60000,120000` |
