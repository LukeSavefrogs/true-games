# Primeros pasos

## Arrancar la app

Solo necesitas Docker.

```sh
docker compose up
```

Abre http://localhost:5173. El primer arranque instala los paquetes. Los correos enviados durante el desarrollo llegan a Mailpit, en http://localhost:8025 (ver [Correos](emails.md)).

Para que otros jueguen desde su móvil, abre un enlace público:

```sh
docker compose up --build tunnel
```

La dirección `https://….trycloudflare.com` aparece en los logs del túnel y cambia en cada arranque.

## Carpetas

- `shared/`: reglas de los juegos, puntos, misiones. Lo usan el cliente y el servidor.
- `server/`: Node y Socket.IO. Salas, partidas en línea, base de datos. Lo que envían los jugadores (formularios de la cuenta, mensajes socket) se comprueba con esquemas [Zod](https://zod.dev) en `server/src/schemas.ts`: añade uno para cada mensaje nuevo.
- `client/`: la app React (Vite, instalable como PWA).
- `docs/`: esta documentación.

Las bases de datos locales están en `data/` (fuera de git).

## Pruebas y comprobaciones

```sh
docker compose run --rm deps npm test
docker compose run --rm deps npm run typecheck
docker compose run --rm deps npm run lint
```

Las pruebas están junto al código (`*.test.ts`) y usan [Vitest](https://vitest.dev). `npm run test:watch` las repite con cada cambio.

[Biome](https://biomejs.dev) busca los errores más comunes en el código, como hooks llamados bajo una condición o listas de React sin claves (reglas en `biome.json`). Los errores paran la CI; los avisos (por ejemplo las dependencias de los hooks) no, pero conviene corregirlos. `npm run lint:fix` corrige solo lo que puede. Biome también formatea el código (espacios, comillas, saltos de línea): ejecuta `npm run format` antes de hacer commit, o deja que lo haga tu editor con la extensión de Biome. La CI falla con los archivos sin formatear. Claude Code formatea solo cada archivo que modifica (hook en `.claude/settings.json`).

Las pruebas end-to-end (`tests/e2e/`) abren la app compilada en un navegador real con [Playwright](https://playwright.dev): todas las páginas de los juegos, partidas contra el ordenador y en solitario, salas online con dos jugadores y un espectador, las cuentas con sus emails (recogidos por un buzón falso), los idiomas y el juego sin conexión. Para ejecutarlas en Docker:

```sh
docker compose run --rm e2e               # todas
docker compose run --rm e2e papersecrets  # solo los archivos con este nombre
```

Los resultados de las pruebas que fallan (`test-results/`) se quedan en un volumen de Docker. Para copiarlos a `data/test-results/`:

```sh
docker compose run --rm --entrypoint "sh -c 'rm -rf data/test-results && mkdir -p data && cp -r test-results data/'" e2e
```

O fuera de Docker:

```sh
npx playwright install chromium   # una vez
npm run e2e                       # compila, arranca un servidor con una base de datos vacía y ejecuta las pruebas
```

Las pruebas que esperan a que se acabe un tiempo usan un segundo servidor, donde algunos límites son más cortos (`SHORT_TIMERS` en `tests/e2e/server.mjs`).

En GitHub, la CI ejecuta typecheck, lint, pruebas, builds y pruebas end-to-end en cada pull request, salvo las que solo cambian la documentación (archivos `.md`, pero no los changelogs) o las skills de Claude (`.claude/skills/`). La comprobación de los sonidos y la de los workflows solo se ejecutan cuando cambian esos archivos.

## Jugar con bots

Para probar a solas un juego en línea o un torneo, crea la sala y llénala de bots. Indica el código de la sala y cuántos quieres (5 si no lo escribes):

```sh
docker compose exec server npm run bots -w server -- ABCD 5
```

Se quedan hasta que pares el comando. No saben jugar a todo: en los demás juegos se van y ganas tú. Los juegos que conocen están en `server/src/scripts/bots.ts`.

## Ajustes para el desarrollo

| Variable | Qué hace | Por defecto |
| --- | --- | --- |
| `VITE_TURN_GAP_MS` | Pausa en los juegos de cartas antes de que el siguiente jugador pueda mover | `500` |
| `VITE_TURN_REMINDER_MS` | Cuánto puede estar quieto un jugador antes de que aparezca "Te toca", en todos los juegos (sin valor: 10 s, 30 s en los juegos lentos) | ninguno |
| `VITE_CPU_PAUSE_LONGER_PERCENT` | Cuánto más larga, en porcentaje, puede ser una pausa del ordenador (al azar) | `20` |

Se leen al compilar el cliente, p. ej. `VITE_TURN_GAP_MS=3000 docker compose up`. En producción se pasan a `docker build --build-arg` (en Render, como variables del servicio). Cada ajuste, con su comprobación y su valor por defecto, está en `client/src/env.ts`.

Todos los demás tiempos de los juegos de cartas (vuelos de las cartas, resaltados) están en `client/src/components/cards/timing.ts`, y las pausas del ordenador de todos los juegos en `client/src/games/cpuTiming.ts`.

## Siguientes pasos

- [Añadir un juego](adding-a-game.md)
- [Traducciones](translations.md)
- [Sonidos](sounds.md)
- [Base de datos](database.md)
- [Correos](emails.md)
- [Despliegue y versiones](deploy.md)
