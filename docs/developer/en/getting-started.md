# Getting started

## Run the app

You only need Docker.

```sh
docker compose up
```

Open http://localhost:5173. The first start installs the packages. Emails sent while you develop go to Mailpit, at http://localhost:8025 (see [Emails](emails.md)).

To let others play from their phone, start a public link:

```sh
docker compose up --build tunnel
```

The `https://….trycloudflare.com` address shows in the tunnel's logs and changes at every start.

## Folders

- `shared/`: game rules, points, missions. Used by both client and server.
- `server/`: Node and Socket.IO. Rooms, online games, database. What players send (account forms, socket messages) is checked with [Zod](https://zod.dev) schemas in `server/src/schemas.ts`: add one for each new message.
- `client/`: the React app (Vite, installable as a PWA).
- `docs/`: this documentation.

Local databases are in `data/` (not in git).

## Tests and checks

```sh
docker compose run --rm deps npm test
docker compose run --rm deps npm run typecheck
docker compose run --rm deps npm run lint
```

Tests sit next to the code (`*.test.ts`) and use [Vitest](https://vitest.dev). `npm run test:watch` runs them again on every change.

[Biome](https://biomejs.dev) checks the code for common mistakes, like hooks called conditionally or a React list without keys (rules in `biome.json`). Errors stop CI; warnings (for example hook dependencies) don't, but are worth fixing. `npm run lint:fix` fixes what it can on its own. Biome also formats the code (spaces, quotes, line breaks): run `npm run format` before committing, or let your editor do it with the Biome extension. CI fails on files that aren't formatted. Claude Code formats each file it edits on its own (hook in `.claude/settings.json`).

End-to-end tests (`tests/e2e/`) open the built app in a real browser with [Playwright](https://playwright.dev): every game page, games against the computer and alone, online rooms with two players and a spectator, accounts with their emails (caught by a fake mailbox), languages and offline play. To run them in Docker:

```sh
docker compose run --rm e2e               # all of them
docker compose run --rm e2e papersecrets  # only the files with this name
```

The results of the tests that fail (`test-results/`) stay in a Docker volume. To copy them to `data/test-results/`:

```sh
docker compose run --rm --entrypoint "sh -c 'rm -rf data/test-results && mkdir -p data && cp -r test-results data/'" e2e
```

Or outside Docker:

```sh
npx playwright install chromium   # once
npm run e2e                       # builds, starts a server on an empty database, runs the tests
```

Tests that wait for a time limit use a second server, where some limits are shorter (`SHORT_TIMERS` in `tests/e2e/server.mjs`).

On GitHub, CI runs the typecheck, the lint, the tests, the builds and the end-to-end tests on every pull request, except those that change only docs (`.md` files, but not the changelogs) or Claude's skills (`.claude/skills/`). The sound check and the workflow check run only when those files change.

## Playing with bots

To try an online game or a tournament alone, create the room and fill it with bots. Give the room code and how many you want (5 if you leave it out):

```sh
docker compose exec server npm run bots -w server -- ABCD 5
```

They stay until you stop the command. They can't play every game: in the others they leave and you win. The games they know are in `server/src/scripts/bots.ts`.

## Settings for development

| Variable | What it does | Default |
| --- | --- | --- |
| `VITE_TURN_GAP_MS` | Pause in card games before the next player can move | `500` |
| `VITE_TURN_REMINDER_MS` | How long a player can stay idle before "Your turn" shows, in every game (unset: 10 s, 30 s in slow games) | none |
| `VITE_CPU_PAUSE_LONGER_PERCENT` | How much longer, in percent, a computer's pause can be (at random) | `20` |

They are read when the client is built, e.g. `VITE_TURN_GAP_MS=3000 docker compose up`. In production pass them to `docker build --build-arg` (on Render, set them on the service). Every setting, with its check and its default, is in `client/src/env.ts`.

All the other card game timings (card flights, highlights) are in `client/src/components/cards/timing.ts`, and the computer's pauses in every game in `client/src/games/cpuTiming.ts`.

## Next steps

- [Add a game](adding-a-game.md)
- [Translations](translations.md)
- [Sounds](sounds.md)
- [Database](database.md)
- [Emails](emails.md)
- [Deploy and releases](deploy.md)
